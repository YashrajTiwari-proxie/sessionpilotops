import { fail } from '@sveltejs/kit';
import type { Actions, PageServerLoad } from './$types';
import { loadOwnProfile } from '$lib/server/profile';
import { getMonthGrid } from '$lib/server/shiftPlan';

export const load: PageServerLoad = async ({ locals: { supabase, user }, parent, url }) => {
	const { profile } = await parent();
	const canManage = profile && ['owner', 'ops_manager', 'manager', 'supervisor'].includes(profile.role);

	const { data: branches } = await supabase.from('branches').select('id, name').eq('restaurant_id', profile?.restaurant_id ?? '');

	const selectedBranchId = url.searchParams.get('branch') || profile?.branch_id || branches?.[0]?.id || '';

	const now = new Date();
	const year = Number(url.searchParams.get('year')) || now.getFullYear();
	const month = Number(url.searchParams.get('month')) || now.getMonth() + 1;

	const grid = getMonthGrid(year, month);
	const rangeStart = grid[0].date;
	const rangeEnd = grid[grid.length - 1].date;

	let dayStats: Record<string, { needed: number; filled: number }> = {};

	if (selectedBranchId) {
		const [reqRes, shiftsRes] = await Promise.all([
			supabase
				.from('shift_requirements')
				.select('id, requirement_date, count_needed')
				.eq('branch_id', selectedBranchId)
				.gte('requirement_date', rangeStart)
				.lte('requirement_date', rangeEnd),
			supabase
				.from('shifts')
				.select('requirement_id, start_time')
				.eq('branch_id', selectedBranchId)
				.gte('start_time', `${rangeStart}T00:00:00`)
				.lte('start_time', `${rangeEnd}T23:59:59`)
				.not('requirement_id', 'is', null)
		]);

		const filledByRequirement = new Map<string, number>();
		for (const s of shiftsRes.data ?? []) {
			if (!s.requirement_id) continue;
			filledByRequirement.set(s.requirement_id, (filledByRequirement.get(s.requirement_id) ?? 0) + 1);
		}

		for (const req of reqRes.data ?? []) {
			const stat = dayStats[req.requirement_date] ?? { needed: 0, filled: 0 };
			stat.needed += req.count_needed;
			stat.filled += Math.min(req.count_needed, filledByRequirement.get(req.id) ?? 0);
			dayStats[req.requirement_date] = stat;
		}
	}

	const leaveQuery = supabase
		.from('leave_requests')
		.select('*, profiles!leave_requests_profile_id_fkey(full_name)')
		.order('created_at', { ascending: false });
	if (!canManage && user) {
		leaveQuery.eq('profile_id', user.id);
	}

	const [shiftsRes, employeesRes, leaveRes, holidaysRes, hoursRes] = await Promise.all([
		supabase.from('shifts').select('*, profiles(full_name)').order('start_time', { ascending: true }).limit(100),
		supabase.from('profiles').select('id, full_name').eq('restaurant_id', profile?.restaurant_id ?? ''),
		leaveQuery,
		supabase
			.from('holidays')
			.select('id, date, name, type, branch_id, custom_open_time, custom_close_time')
			.eq('restaurant_id', profile?.restaurant_id ?? '')
			.gte('date', rangeStart)
			.lte('date', rangeEnd),
		selectedBranchId ? supabase.from('branch_hours').select('day_of_week, is_closed').eq('branch_id', selectedBranchId) : Promise.resolve({ data: [] })
	]);

	const holidaysByDate: Record<string, { id: string; name: string; type: string }[]> = {};
	for (const h of holidaysRes.data ?? []) {
		if (h.branch_id && h.branch_id !== selectedBranchId) continue;
		const list = holidaysByDate[h.date] ?? [];
		list.push({ id: h.id, name: h.name, type: h.type });
		holidaysByDate[h.date] = list;
	}

	const closedWeekdays = new Set((hoursRes.data ?? []).filter((h) => h.is_closed).map((h) => h.day_of_week));

	return {
		branches: branches ?? [],
		selectedBranchId,
		year,
		month,
		grid,
		dayStats,
		shifts: shiftsRes.data ?? [],
		employees: employeesRes.data ?? [],
		leaveRequests: leaveRes.data ?? [],
		holidaysByDate,
		closedWeekdays: [...closedWeekdays],
		canManage
	};
};

export const actions: Actions = {
	createShift: async ({ request, locals: { supabase, user } }) => {
		const profile = await loadOwnProfile(supabase, user);
		const formData = await request.formData();
		const profileId = String(formData.get('profileId') ?? '');
		const position = String(formData.get('position') ?? '').trim();
		const station = String(formData.get('station') ?? '').trim();
		const startTime = String(formData.get('startTime') ?? '');
		const endTime = String(formData.get('endTime') ?? '');

		if (!profileId || !position || !startTime || !endTime) {
			return fail(400, { error: 'All fields except station are required.' });
		}
		if (!profile?.branch_id) {
			return fail(400, { error: 'You must be assigned to a branch to create shifts.' });
		}

		const { error: insertError } = await supabase.from('shifts').insert({
			branch_id: profile.branch_id,
			profile_id: profileId,
			position,
			station: station || null,
			start_time: startTime,
			end_time: endTime
		});

		if (insertError) return fail(400, { error: insertError.message });
		return { success: true };
	},

	deleteShift: async ({ request, locals: { supabase } }) => {
		const formData = await request.formData();
		const id = String(formData.get('id') ?? '');
		const { error: deleteError } = await supabase.from('shifts').delete().eq('id', id);
		if (deleteError) return fail(400, { error: deleteError.message });
		return { success: true };
	},

	requestLeave: async ({ request, locals: { supabase, user } }) => {
		const formData = await request.formData();
		const type = String(formData.get('type') ?? '').trim();
		const startDate = String(formData.get('startDate') ?? '');
		const endDate = String(formData.get('endDate') ?? '');

		if (!type || !startDate || !endDate) return fail(400, { error: 'All fields are required.' });
		if (!user) return fail(401, { error: 'Not authenticated.' });

		const { error: insertError } = await supabase.from('leave_requests').insert({
			profile_id: user.id,
			type,
			start_date: startDate,
			end_date: endDate
		});

		if (insertError) return fail(400, { error: insertError.message });
		return { success: true };
	},

	updateLeaveStatus: async ({ request, locals: { supabase, user } }) => {
		const formData = await request.formData();
		const id = String(formData.get('id') ?? '');
		const status = String(formData.get('status') ?? '');

		const { error: updateError } = await supabase
			.from('leave_requests')
			.update({ status, approved_by: user?.id ?? null })
			.eq('id', id);

		if (updateError) return fail(400, { error: updateError.message });
		return { success: true };
	}
};
