import type { SupabaseClient, User } from '@supabase/supabase-js';

type BranchProfile = { branch_id?: string | null } | null;

/** The employee-self-service slice of the attendance page: own open record, own history, own hours-this-week. Managers get a separate filterable report instead, which stays web-only. */
export async function loadMyAttendance(supabase: SupabaseClient, user: User | null, profile: BranchProfile) {
	const openRecordRes = user
		? await supabase.from('attendance').select('*').eq('profile_id', user.id).is('clock_out', null).maybeSingle()
		: { data: null };

	const myBranchRes = profile?.branch_id
		? await supabase.from('branches').select('name, checkin_method').eq('id', profile.branch_id).maybeSingle()
		: { data: null };

	let history: any[] = [];
	if (user) {
		const { data } = await supabase
			.from('attendance')
			.select('*, profiles(full_name)')
			.eq('profile_id', user.id)
			.order('clock_in', { ascending: false })
			.limit(50);
		history = data ?? [];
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
		weekMinutes,
		weekDays,
		checkinMethod: (myBranchRes.data?.checkin_method ?? 'pin') as 'pin' | 'qr',
		myBranchName: myBranchRes.data?.name ?? null
	};
}
