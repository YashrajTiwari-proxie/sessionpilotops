import type { PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ locals: { supabase, user }, parent }) => {
	const { profile } = await parent();
	const canManage = profile && ['owner', 'ops_manager', 'manager'].includes(profile.role);

	const runsQuery = supabase
		.from('checklist_runs')
		.select('*, checklists(title, type, is_recurring), profiles(full_name)')
		.order('due_at', { ascending: true });

	if (!canManage && user) {
		runsQuery.eq('assigned_to', user.id);
	}

	const [branchesRes, checklistsRes, runsRes] = await Promise.all([
		supabase.from('branches').select('id, name').eq('restaurant_id', profile?.restaurant_id ?? ''),
		supabase.from('checklists').select('*, checklist_items(id)').order('created_at', { ascending: false }),
		runsQuery
	]);

	const checklists = checklistsRes.data ?? [];
	const branches = (branchesRes.data ?? []).map((branch) => {
		const branchChecklists = checklists.filter((c) => c.branch_id === branch.id);
		return {
			...branch,
			routines: branchChecklists.filter((c) => c.is_recurring),
			oneTime: branchChecklists.filter((c) => !c.is_recurring)
		};
	});

	const allRuns = runsRes.data ?? [];

	const todayStart = new Date();
	todayStart.setHours(0, 0, 0, 0);
	const todayEnd = new Date(todayStart.getTime() + 24 * 60 * 60 * 1000);

	const openRuns = allRuns.filter((r) => r.status !== 'completed');
	const completedRuns = allRuns.filter((r) => r.status === 'completed');

	const overdueRuns = openRuns.filter((r) => r.due_at && new Date(r.due_at) < todayStart);
	const dueTodayRuns = openRuns.filter((r) => r.due_at && new Date(r.due_at) >= todayStart && new Date(r.due_at) < todayEnd);
	const upcomingRoutineRuns = openRuns.filter(
		(r) => r.checklists?.is_recurring && (!r.due_at || new Date(r.due_at) >= todayEnd)
	);
	const otherUpcomingRuns = openRuns.filter(
		(r) => !r.checklists?.is_recurring && (!r.due_at || new Date(r.due_at) >= todayEnd)
	);

	return {
		branches,
		overdueRuns,
		dueTodayRuns,
		upcomingRoutineRuns,
		otherUpcomingRuns,
		completedRuns: completedRuns.slice(0, 15),
		completedTotal: completedRuns.length,
		canManage
	};
};
