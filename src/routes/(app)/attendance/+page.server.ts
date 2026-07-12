import { fail } from '@sveltejs/kit';
import type { Actions, PageServerLoad } from './$types';
import { loadOwnProfile } from '$lib/server/profile';

export const load: PageServerLoad = async ({ locals: { supabase, user }, parent }) => {
	const { profile } = await parent();
	const canManage = profile && ['owner', 'ops_manager', 'manager', 'supervisor'].includes(profile.role);

	const openRecordRes = user
		? await supabase.from('attendance').select('*').eq('profile_id', user.id).is('clock_out', null).maybeSingle()
		: { data: null };

	const myBranchRes = profile?.branch_id
		? await supabase.from('branches').select('name, checkin_method').eq('id', profile.branch_id).maybeSingle()
		: { data: null };
	const checkinMethod = (myBranchRes.data?.checkin_method ?? 'pin') as 'pin' | 'qr';
	const myBranchName = myBranchRes.data?.name ?? null;

	const historyQuery = supabase
		.from('attendance')
		.select('*, profiles(full_name)')
		.order('clock_in', { ascending: false })
		.limit(50);

	if (!canManage && user) {
		historyQuery.eq('profile_id', user.id);
	}

	const { data: history } = await historyQuery;

	const branchesRes = canManage && profile?.restaurant_id
		? await supabase.from('branches').select('id, name, kiosk_token').eq('restaurant_id', profile.restaurant_id).order('name')
		: { data: [] };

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
		history: history ?? [],
		canManage,
		weekMinutes,
		weekDays,
		branches: branchesRes.data ?? [],
		checkinMethod,
		myBranchName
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
	}
};
