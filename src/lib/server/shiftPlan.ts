import type { SupabaseClient } from '@supabase/supabase-js';

export function parseDateOnly(dateStr: string): Date {
	const [y, m, d] = dateStr.split('-').map(Number);
	return new Date(y, m - 1, d);
}

export function formatDateOnly(d: Date): string {
	return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

export function startOfWeek(dateStr: string): string {
	const d = parseDateOnly(dateStr);
	const day = d.getDay();
	const diff = (day === 0 ? -6 : 1) - day;
	d.setDate(d.getDate() + diff);
	return formatDateOnly(d);
}

export function endOfWeek(dateStr: string): string {
	const start = parseDateOnly(startOfWeek(dateStr));
	start.setDate(start.getDate() + 6);
	return formatDateOnly(start);
}

/** Calendar grid for a month, padded to full weeks (Mon-Sun). `month` is 1-indexed. */
export function getMonthGrid(year: number, month: number): { date: string; inMonth: boolean }[] {
	const first = new Date(year, month - 1, 1);
	const last = new Date(year, month, 0);
	const firstWeekday = (first.getDay() + 6) % 7; // 0 = Monday
	const lastWeekday = (last.getDay() + 6) % 7;

	const days: { date: string; inMonth: boolean }[] = [];

	for (let i = firstWeekday; i > 0; i--) {
		const d = new Date(first);
		d.setDate(d.getDate() - i);
		days.push({ date: formatDateOnly(d), inMonth: false });
	}
	for (let d = 1; d <= last.getDate(); d++) {
		days.push({ date: formatDateOnly(new Date(year, month - 1, d)), inMonth: true });
	}
	for (let i = 1; i < 7 - lastWeekday; i++) {
		const d = new Date(last);
		d.setDate(d.getDate() + i);
		days.push({ date: formatDateOnly(d), inMonth: false });
	}

	return days;
}

function timeToMinutes(time: string): number {
	const [h, m] = time.split(':').map(Number);
	return h * 60 + m;
}

interface AutoAssignResult {
	assigned: number;
	stillMissing: number;
}

/**
 * Fair-rotation auto-assign: for each unfilled requirement slot, pick candidates who
 * hold the matching job role, aren't on approved leave, aren't already scheduled that
 * day, ranked by ascending hours already scheduled in the Mon-Sun week containing `date`.
 */
export async function autoAssignDay(supabase: SupabaseClient, branchId: string, date: string): Promise<AutoAssignResult> {
	const { data: requirements } = await supabase
		.from('shift_requirements')
		.select('*, job_roles(name)')
		.eq('branch_id', branchId)
		.eq('requirement_date', date);

	if (!requirements || requirements.length === 0) {
		return { assigned: 0, stillMissing: 0 };
	}

	const dayStart = `${date}T00:00:00`;
	const dayEnd = `${date}T23:59:59`;

	const { data: dayShifts } = await supabase
		.from('shifts')
		.select('id, profile_id, requirement_id')
		.eq('branch_id', branchId)
		.gte('start_time', dayStart)
		.lte('start_time', dayEnd);

	const { data: leaves } = await supabase
		.from('leave_requests')
		.select('profile_id')
		.eq('status', 'approved')
		.lte('start_date', date)
		.gte('end_date', date);
	const onLeave = new Set((leaves ?? []).map((l) => l.profile_id));

	const weekStart = startOfWeek(date);
	const weekEnd = endOfWeek(date);
	const { data: weekShifts } = await supabase
		.from('shifts')
		.select('profile_id, start_time, end_time')
		.eq('branch_id', branchId)
		.gte('start_time', `${weekStart}T00:00:00`)
		.lte('start_time', `${weekEnd}T23:59:59`);

	const hoursByProfile = new Map<string, number>();
	for (const s of weekShifts ?? []) {
		const hrs = (new Date(s.end_time).getTime() - new Date(s.start_time).getTime()) / 3600000;
		hoursByProfile.set(s.profile_id, (hoursByProfile.get(s.profile_id) ?? 0) + hrs);
	}

	const busyProfileIds = new Set((dayShifts ?? []).map((s) => s.profile_id));

	let assigned = 0;
	let stillMissing = 0;
	const newShiftRows: Record<string, unknown>[] = [];

	for (const req of requirements) {
		const filled = (dayShifts ?? []).filter((s) => s.requirement_id === req.id).length;
		let missing = req.count_needed - filled;
		if (missing <= 0) continue;

		const { data: candidateRoles } = await supabase
			.from('employee_job_roles')
			.select('profiles!inner(id, full_name, branch_id)')
			.eq('job_role_id', req.job_role_id);

		const candidates = (candidateRoles ?? [])
			.map((c) => c.profiles as unknown as { id: string; full_name: string; branch_id: string | null })
			.filter((p) => p && p.branch_id === branchId)
			.filter((p) => !onLeave.has(p.id))
			.filter((p) => !busyProfileIds.has(p.id))
			.sort((a, b) => (hoursByProfile.get(a.id) ?? 0) - (hoursByProfile.get(b.id) ?? 0));

		const picked = candidates.slice(0, missing);
		const shiftHours = (timeToMinutes(req.end_time) - timeToMinutes(req.start_time)) / 60;

		for (const p of picked) {
			newShiftRows.push({
				branch_id: branchId,
				profile_id: p.id,
				job_role_id: req.job_role_id,
				requirement_id: req.id,
				position: req.job_roles?.name ?? 'Shift',
				station: req.station,
				start_time: `${date}T${req.start_time}`,
				end_time: `${date}T${req.end_time}`,
				status: 'scheduled'
			});
			busyProfileIds.add(p.id);
			hoursByProfile.set(p.id, (hoursByProfile.get(p.id) ?? 0) + shiftHours);
			assigned++;
			missing--;
		}
		stillMissing += Math.max(0, missing);
	}

	if (newShiftRows.length > 0) {
		await supabase.from('shifts').insert(newShiftRows);
	}

	return { assigned, stillMissing };
}
