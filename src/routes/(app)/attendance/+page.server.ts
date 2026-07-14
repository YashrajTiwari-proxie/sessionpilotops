import { fail } from '@sveltejs/kit';
import type { Actions, PageServerLoad } from './$types';
import { loadOwnProfile } from '$lib/server/profile';
import { loadMyAttendance } from '$lib/server/attendanceHistory';
import { clockIn as clockInShared, clockOut as clockOutShared } from '$lib/server/myShifts';

function defaultReportRange() {
	const end = new Date();
	const start = new Date(end);
	start.setDate(start.getDate() - 6);
	return { start: start.toISOString().slice(0, 10), end: end.toISOString().slice(0, 10) };
}

export const load: PageServerLoad = async ({ url, locals: { supabase, user }, parent }) => {
	const { profile } = await parent();
	const canManage = profile && ['owner', 'ops_manager', 'manager', 'supervisor'].includes(profile.role);
	const canForceClockOut = profile && ['owner', 'ops_manager', 'manager'].includes(profile.role);

	const mine = await loadMyAttendance(supabase, user, profile);

	// Managers get the filterable report below instead of a flat unfiltered list.
	const history = canManage ? [] : mine.history;

	const branchesRes = canManage && profile?.restaurant_id
		? await supabase.from('branches').select('id, name, kiosk_token').eq('restaurant_id', profile.restaurant_id).order('name')
		: { data: [] };

	let onSiteNow: any[] = [];
	let reportRows: any[] = [];
	const defaultRange = defaultReportRange();
	const reportStart = url.searchParams.get('start') || defaultRange.start;
	const reportEnd = url.searchParams.get('end') || defaultRange.end;
	const reportBranchId = url.searchParams.get('branch') || '';

	if (canManage) {
		const reportEndBoundary = new Date(`${reportEnd}T00:00:00`);
		reportEndBoundary.setDate(reportEndBoundary.getDate() + 1);

		let reportQuery = supabase
			.from('attendance')
			.select('*, profiles(full_name, employee_code), branches(name)')
			.gte('clock_in', `${reportStart}T00:00:00`)
			.lt('clock_in', reportEndBoundary.toISOString())
			.order('clock_in', { ascending: false });
		if (reportBranchId) reportQuery = reportQuery.eq('branch_id', reportBranchId);

		const [onSiteRes, reportRes] = await Promise.all([
			supabase.from('attendance').select('*, profiles(full_name), branches(name)').is('clock_out', null).order('clock_in'),
			reportQuery
		]);
		onSiteNow = onSiteRes.data ?? [];
		reportRows = reportRes.data ?? [];
	}

	return {
		openRecord: mine.openRecord,
		history,
		canManage,
		canForceClockOut,
		weekMinutes: mine.weekMinutes,
		weekDays: mine.weekDays,
		branches: branchesRes.data ?? [],
		checkinMethod: mine.checkinMethod,
		myBranchName: mine.myBranchName,
		onSiteNow,
		reportRows,
		reportStart,
		reportEnd,
		reportBranchId
	};
};

export const actions: Actions = {
	clockIn: async ({ locals: { supabase, user } }) => {
		const result = await clockInShared(supabase, user);
		if ('error' in result) return fail(result.status, { error: result.error });
		return { success: true };
	},

	clockOut: async ({ request, locals: { supabase, user } }) => {
		const formData = await request.formData();
		const id = String(formData.get('id') ?? '');
		const result = await clockOutShared(supabase, user, id);
		if ('error' in result) return fail(result.status, { error: result.error });
		return { success: true };
	},

	// A manager clocking someone else out (e.g. they forgot) - deliberately separate from the
	// self-service clockOut above, which enforces the *caller's own* branch QR requirement; that
	// check doesn't make sense for an admin override on someone else's record.
	forceClockOut: async ({ request, locals: { supabase, user } }) => {
		const viewer = await loadOwnProfile(supabase, user);
		if (!viewer || !['owner', 'ops_manager', 'manager'].includes(viewer.role)) {
			return fail(403, { error: 'Only managers can clock someone else out.' });
		}

		const formData = await request.formData();
		const id = String(formData.get('id') ?? '');
		if (!id) return fail(400, { error: 'Missing attendance record.' });

		const { error: updateError } = await supabase.from('attendance').update({ clock_out: new Date().toISOString() }).eq('id', id);
		if (updateError) return fail(400, { error: updateError.message });
		return { success: true };
	}
};
