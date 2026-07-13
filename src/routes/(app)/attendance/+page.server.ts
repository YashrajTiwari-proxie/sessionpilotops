import { fail } from '@sveltejs/kit';
import type { Actions, PageServerLoad } from './$types';
import { loadOwnProfile } from '$lib/server/profile';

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

	const openRecordRes = user
		? await supabase.from('attendance').select('*').eq('profile_id', user.id).is('clock_out', null).maybeSingle()
		: { data: null };

	const myBranchRes = profile?.branch_id
		? await supabase.from('branches').select('name, checkin_method').eq('id', profile.branch_id).maybeSingle()
		: { data: null };
	const checkinMethod = (myBranchRes.data?.checkin_method ?? 'pin') as 'pin' | 'qr';
	const myBranchName = myBranchRes.data?.name ?? null;

	// Managers get the filterable report below instead of a flat unfiltered list.
	let history: any[] = [];
	if (!canManage && user) {
		const { data } = await supabase
			.from('attendance')
			.select('*, profiles(full_name)')
			.eq('profile_id', user.id)
			.order('clock_in', { ascending: false })
			.limit(50);
		history = data ?? [];
	}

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

	// Own hours this week (Monday-based) for the summary tiles.
	const weekStart = new Date();
	weekStart.setHours(0, 0, 0, 0);
	weekStart.setDate(weekStart.getDate() - ((weekStart.getDay() + 6) % 7));

	let weekMinutes = 0;
	let weekDays = 0;
	if (user) {
		const { data: weekRecords } = await supabase
			.from('attendance')
			.select('clock_in, clock_out')
			.eq('profile_id', user.id)
			.gte('clock_in', weekStart.toISOString());
		const now = Date.now();
		const days = new Set<string>();
		for (const record of weekRecords ?? []) {
			const end = record.clock_out ? new Date(record.clock_out).getTime() : now;
			weekMinutes += Math.max(0, Math.round((end - new Date(record.clock_in).getTime()) / 60000));
			days.add(record.clock_in.slice(0, 10));
		}
		weekDays = days.size;
	}

	return {
		openRecord: openRecordRes.data,
		history,
		canManage,
		canForceClockOut,
		weekMinutes,
		weekDays,
		branches: branchesRes.data ?? [],
		checkinMethod,
		myBranchName,
		onSiteNow,
		reportRows,
		reportStart,
		reportEnd,
		reportBranchId
	};
};

export const actions: Actions = {
	clockIn: async ({ locals: { supabase, user } }) => {
		const profile = await loadOwnProfile(supabase, user);
		if (!user || !profile?.branch_id) {
			return fail(400, { error: 'You must be assigned to a branch to clock in.' });
		}

		const { data: branch } = await supabase.from('branches').select('checkin_method').eq('id', profile.branch_id).single();
		if (branch?.checkin_method === 'qr') {
			return fail(400, { error: 'This branch uses QR check-in - scan the code displayed at your branch to clock in.' });
		}

		const now = new Date();
		const { data: activeShift } = await supabase
			.from('shifts')
			.select('start_time')
			.eq('profile_id', user.id)
			.lte('start_time', new Date(now.getTime() + 60 * 60 * 1000).toISOString())
			.gte('end_time', now.toISOString())
			.maybeSingle();

		let status = 'normal';
		if (activeShift) {
			const startTime = new Date(activeShift.start_time);
			if (now.getTime() - startTime.getTime() > 10 * 60 * 1000) status = 'late';
		}

		const { error: insertError } = await supabase.from('attendance').insert({
			profile_id: user.id,
			branch_id: profile.branch_id,
			clock_in: now.toISOString(),
			method: 'pin',
			status
		});

		if (insertError) return fail(400, { error: insertError.message });
		return { success: true };
	},

	clockOut: async ({ request, locals: { supabase, user } }) => {
		const profile = await loadOwnProfile(supabase, user);
		if (profile?.branch_id) {
			const { data: branch } = await supabase.from('branches').select('checkin_method').eq('id', profile.branch_id).single();
			if (branch?.checkin_method === 'qr') {
				return fail(400, { error: 'This branch uses QR check-in - scan the code displayed at your branch to clock out.' });
			}
		}

		const formData = await request.formData();
		const id = String(formData.get('id') ?? '');

		const { error: updateError } = await supabase.from('attendance').update({ clock_out: new Date().toISOString() }).eq('id', id);
		if (updateError) return fail(400, { error: updateError.message });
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
