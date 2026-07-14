import type { SupabaseClient, User } from '@supabase/supabase-js';
import { formatDateOnly, getMonthGrid } from './shiftPlan';

function todayStr(): string {
	return formatDateOnly(new Date());
}

type BranchProfile = { branch_id?: string | null } | null;

export async function loadMyShifts(
	supabase: SupabaseClient,
	user: User | null,
	profile: BranchProfile,
	params: { selectedDate?: string | null; monthAnchor?: string | null }
) {
	const selectedDate = params.selectedDate || todayStr();
	const monthAnchor = params.monthAnchor || selectedDate.slice(0, 7);
	const [year, month] = monthAnchor.split('-').map(Number);

	const grid = getMonthGrid(year, month);
	const gridStart = grid[0].date;
	const gridEnd = grid[grid.length - 1].date;

	const branchId = profile?.branch_id ?? null;

	const openRecordRes = user ? await supabase.from('attendance').select('*').eq('profile_id', user.id).is('clock_out', null).maybeSingle() : { data: null };

	if (!branchId || !user) {
		return {
			selectedDate,
			monthAnchor,
			year,
			month,
			grid,
			daysWithMyShifts: [] as string[],
			myShiftsToday: [],
			requirements: [],
			branchName: null,
			checkinMethod: 'pin' as const,
			openRecord: openRecordRes.data,
			openTime: null,
			closeTime: null,
			isClosed: false,
			holidayLabel: null,
			canClockIn: false
		};
	}

	const weekday = new Date(`${selectedDate}T00:00:00`).getDay();
	const now = new Date();

	const [myShiftsRes, myRequestsRes, requirementsRes, dayShiftsRes, branchRes, hoursRowRes, holidayRowsRes, currentShiftRes] = await Promise.all([
		supabase
			.from('shifts')
			.select('id, start_time, end_time, position, station')
			.eq('profile_id', user.id)
			.gte('start_time', `${gridStart}T00:00:00`)
			.lte('start_time', `${gridEnd}T23:59:59`),
		supabase.from('shift_requests').select('id, requirement_id, status').eq('profile_id', user.id),
		// Only real role requirements are ever requestable - there's no such
		// thing as a generic "open slot" without a role attached to it.
		supabase
			.from('shift_requirements')
			.select('*, job_roles(name)')
			.eq('branch_id', branchId)
			.eq('requirement_date', selectedDate)
			.not('job_role_id', 'is', null)
			.order('start_time'),
		supabase
			.from('shifts')
			.select('id, requirement_id, profile_id')
			.eq('branch_id', branchId)
			.gte('start_time', `${selectedDate}T00:00:00`)
			.lte('start_time', `${selectedDate}T23:59:59`),
		supabase.from('branches').select('name, restaurant_id, checkin_method').eq('id', branchId).single(),
		supabase.from('branch_hours').select('is_closed, open_time, close_time').eq('branch_id', branchId).eq('day_of_week', weekday).maybeSingle(),
		supabase.from('holidays').select('*').eq('date', selectedDate),
		supabase
			.from('shifts')
			.select('id')
			.eq('profile_id', user.id)
			.lte('start_time', new Date(now.getTime() + 15 * 60 * 1000).toISOString())
			.gte('end_time', now.toISOString())
			.limit(1)
	]);

	const myShifts = myShiftsRes.data ?? [];
	const daysWithMyShifts = [...new Set(myShifts.map((s) => s.start_time.slice(0, 10)))];
	const myRequestByRequirement = new Map(myRequestsRes.data?.map((r) => [r.requirement_id, r]) ?? []);
	const dayShifts = dayShiftsRes.data ?? [];

	const requirements = (requirementsRes.data ?? []).map((req) => {
		const shiftsForReq = dayShifts.filter((s) => s.requirement_id === req.id);
		const amAssigned = shiftsForReq.some((s) => s.profile_id === user.id);
		return { ...req, filled: shiftsForReq.length, amAssigned, myRequest: myRequestByRequirement.get(req.id) ?? null };
	});

	const myShiftsToday = myShifts.filter((s) => s.start_time.slice(0, 10) === selectedDate);

	const holidayToday = (holidayRowsRes.data ?? []).find((h) => !h.branch_id || h.branch_id === branchId) ?? null;
	let isClosed = hoursRowRes.data?.is_closed ?? false;
	let openTime: string | null = hoursRowRes.data?.open_time ?? null;
	let closeTime: string | null = hoursRowRes.data?.close_time ?? null;
	let holidayLabel: string | null = null;

	if (holidayToday) {
		holidayLabel = holidayToday.name;
		if (holidayToday.type === 'closed') {
			isClosed = true;
		} else if (holidayToday.type === 'custom_hours' && holidayToday.custom_open_time && holidayToday.custom_close_time) {
			openTime = holidayToday.custom_open_time;
			closeTime = holidayToday.custom_close_time;
			isClosed = false;
		}
	}

	return {
		selectedDate,
		monthAnchor,
		year,
		month,
		grid,
		daysWithMyShifts,
		myShiftsToday,
		requirements,
		branchName: branchRes.data?.name ?? null,
		checkinMethod: (branchRes.data?.checkin_method ?? 'pin') as 'pin' | 'qr',
		openRecord: openRecordRes.data,
		openTime,
		closeTime,
		isClosed,
		holidayLabel,
		canClockIn: (currentShiftRes.data ?? []).length > 0
	};
}

export type ShiftActionResult = { success: true } | { error: string; status: number };

export async function clockIn(supabase: SupabaseClient, user: User | null): Promise<ShiftActionResult> {
	if (!user) return { error: 'Not signed in.', status: 401 };
	const { data: profile } = await supabase.from('profiles').select('branch_id').eq('id', user.id).single();
	if (!profile?.branch_id) return { error: 'You must be assigned to a branch to clock in.', status: 400 };

	// The button itself is hidden client-side when the branch is on QR
	// check-in, but re-check server-side so a stale page/raw request can't
	// bypass the requirement to actually scan the code.
	const { data: branch } = await supabase.from('branches').select('checkin_method').eq('id', profile.branch_id).single();
	if (branch?.checkin_method === 'qr') {
		return { error: 'This branch uses QR check-in - scan the code displayed at your branch to clock in.', status: 400 };
	}

	const now = new Date();
	const { data: activeShift } = await supabase
		.from('shifts')
		.select('start_time')
		.eq('profile_id', user.id)
		.lte('start_time', new Date(now.getTime() + 60 * 60 * 1000).toISOString())
		.gte('end_time', now.toISOString())
		.maybeSingle();

	if (!activeShift) return { error: "You don't have an approved shift right now.", status: 400 };

	let status = 'normal';
	const startTime = new Date(activeShift.start_time);
	if (now.getTime() - startTime.getTime() > 10 * 60 * 1000) status = 'late';

	const { error: insertError } = await supabase.from('attendance').insert({
		profile_id: user.id,
		branch_id: profile.branch_id,
		clock_in: now.toISOString(),
		method: 'pin',
		status
	});

	if (insertError) return { error: insertError.message, status: 400 };
	return { success: true };
}

export async function clockOut(supabase: SupabaseClient, user: User | null, id: string): Promise<ShiftActionResult> {
	if (!user) return { error: 'Not signed in.', status: 401 };
	const { data: profile } = await supabase.from('profiles').select('branch_id').eq('id', user.id).single();
	if (profile?.branch_id) {
		const { data: branch } = await supabase.from('branches').select('checkin_method').eq('id', profile.branch_id).single();
		if (branch?.checkin_method === 'qr') {
			return { error: 'This branch uses QR check-in - scan the code displayed at your branch to clock out.', status: 400 };
		}
	}

	const { error: updateError } = await supabase.from('attendance').update({ clock_out: new Date().toISOString() }).eq('id', id);
	if (updateError) return { error: updateError.message, status: 400 };
	return { success: true };
}

export async function requestShift(supabase: SupabaseClient, user: User | null, requirementId: string): Promise<ShiftActionResult> {
	if (!user) return { error: 'Not signed in.', status: 401 };
	if (!requirementId) return { error: 'Missing shift.', status: 400 };

	const { error: insertError } = await supabase.from('shift_requests').insert({ requirement_id: requirementId, profile_id: user.id });
	if (insertError) {
		if (insertError.code === '23505') return { error: "You've already requested this shift.", status: 400 };
		return { error: insertError.message, status: 400 };
	}
	return { success: true };
}

export async function withdrawRequest(supabase: SupabaseClient, user: User | null, id: string): Promise<ShiftActionResult> {
	if (!user) return { error: 'Not signed in.', status: 401 };
	const { error: deleteError } = await supabase.from('shift_requests').delete().eq('id', id).eq('profile_id', user.id);
	if (deleteError) return { error: deleteError.message, status: 400 };
	return { success: true };
}
