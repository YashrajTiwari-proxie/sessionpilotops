import type { SupabaseClient } from '@supabase/supabase-js';

export type PayrollPeriod = 'this_week' | 'last_week' | 'this_month' | 'last_month';

export const PERIOD_LABELS: Record<PayrollPeriod, string> = {
	this_week: 'This week',
	last_week: 'Last week',
	this_month: 'This month',
	last_month: 'Last month'
};

const DAILY_OVERTIME_MINUTES = 8 * 60;

/** Monday-based start of week. */
function startOfWeek(d: Date): Date {
	const out = new Date(d);
	out.setHours(0, 0, 0, 0);
	const day = (out.getDay() + 6) % 7;
	out.setDate(out.getDate() - day);
	return out;
}

export function resolvePeriod(period: string): { period: PayrollPeriod; start: Date; end: Date } {
	const now = new Date();
	switch (period) {
		case 'last_week': {
			const end = startOfWeek(now);
			const start = new Date(end);
			start.setDate(start.getDate() - 7);
			return { period: 'last_week', start, end };
		}
		case 'this_month': {
			const start = new Date(now.getFullYear(), now.getMonth(), 1);
			const end = new Date(now.getFullYear(), now.getMonth() + 1, 1);
			return { period: 'this_month', start, end };
		}
		case 'last_month': {
			const start = new Date(now.getFullYear(), now.getMonth() - 1, 1);
			const end = new Date(now.getFullYear(), now.getMonth(), 1);
			return { period: 'last_month', start, end };
		}
		default: {
			const start = startOfWeek(now);
			const end = new Date(start);
			end.setDate(end.getDate() + 7);
			return { period: 'this_week', start, end };
		}
	}
}

interface AttendanceRecord {
	profile_id: string;
	branch_id: string;
	clock_in: string;
	clock_out: string | null;
	status: string;
	profiles: { full_name: string; employee_code: string | null; hourly_rate: number | null } | null;
	branches: { name: string } | null;
}

export interface PayrollRow {
	profileId: string;
	name: string;
	employeeCode: string | null;
	branchName: string;
	days: number;
	minutes: number;
	overtimeMinutes: number;
	lateCount: number;
	onShiftNow: boolean;
	hourlyRate: number | null;
	pay: number | null;
}

export interface DayEntry {
	date: string;
	branchName: string;
	clockIn: string;
	clockOut: string | null;
	minutes: number;
	status: string;
}

function minutesWorked(record: AttendanceRecord, now: Date, periodEnd: Date): number {
	const start = new Date(record.clock_in);
	// Open records accrue up to "now" (capped at the period end for past periods).
	const effectiveEnd = record.clock_out ? new Date(record.clock_out) : now < periodEnd ? now : periodEnd;
	return Math.max(0, Math.round((effectiveEnd.getTime() - start.getTime()) / 60000));
}

function unwrap<T>(value: T | T[] | null): T | null {
	return Array.isArray(value) ? (value[0] ?? null) : value;
}

export async function loadPayroll(
	supabase: SupabaseClient,
	options: { start: Date; end: Date; profileId?: string; branchId?: string }
): Promise<{ rows: PayrollRow[]; entries: DayEntry[] }> {
	let query = supabase
		.from('attendance')
		.select('profile_id, branch_id, clock_in, clock_out, status, profiles(full_name, employee_code, hourly_rate), branches(name)')
		.gte('clock_in', options.start.toISOString())
		.lt('clock_in', options.end.toISOString())
		.order('clock_in', { ascending: true });

	if (options.profileId) query = query.eq('profile_id', options.profileId);
	if (options.branchId) query = query.eq('branch_id', options.branchId);

	const { data } = await query;
	const records = (data ?? []) as unknown as AttendanceRecord[];
	const now = new Date();

	const entries: DayEntry[] = records.map((record) => ({
		date: record.clock_in.slice(0, 10),
		branchName: unwrap(record.branches)?.name ?? 'Unknown branch',
		clockIn: record.clock_in,
		clockOut: record.clock_out,
		minutes: minutesWorked(record, now, options.end),
		status: record.status
	}));

	// Aggregate per employee, tracking per-day minutes for the daily overtime rule.
	const byProfile = new Map<string, PayrollRow & { dayMinutes: Map<string, number> }>();
	for (const record of records) {
		const profile = unwrap(record.profiles);
		let row = byProfile.get(record.profile_id);
		if (!row) {
			row = {
				profileId: record.profile_id,
				name: profile?.full_name ?? 'Employee',
				employeeCode: profile?.employee_code ?? null,
				branchName: unwrap(record.branches)?.name ?? 'Unknown branch',
				days: 0,
				minutes: 0,
				overtimeMinutes: 0,
				lateCount: 0,
				onShiftNow: false,
				hourlyRate: profile?.hourly_rate ?? null,
				pay: null,
				dayMinutes: new Map()
			};
			byProfile.set(record.profile_id, row);
		}

		const minutes = minutesWorked(record, now, options.end);
		const day = record.clock_in.slice(0, 10);
		row.minutes += minutes;
		row.dayMinutes.set(day, (row.dayMinutes.get(day) ?? 0) + minutes);
		if (record.status === 'late') row.lateCount += 1;
		if (!record.clock_out) row.onShiftNow = true;
	}

	const rows: PayrollRow[] = [...byProfile.values()].map(({ dayMinutes, ...row }) => {
		row.days = dayMinutes.size;
		for (const dayTotal of dayMinutes.values()) {
			if (dayTotal > DAILY_OVERTIME_MINUTES) row.overtimeMinutes += dayTotal - DAILY_OVERTIME_MINUTES;
		}
		if (row.hourlyRate !== null) {
			row.pay = Math.round((row.minutes / 60) * row.hourlyRate * 100) / 100;
		}
		return row;
	});

	rows.sort((a, b) => b.minutes - a.minutes);
	return { rows, entries };
}

export function payrollCsv(rows: PayrollRow[]): string {
	const escape = (value: string | number | null) => {
		const s = value === null ? '' : String(value);
		return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
	};
	const lines = [
		['Employee', 'Employee code', 'Branch', 'Days worked', 'Hours', 'Overtime hours', 'Late arrivals', 'Hourly rate (SEK)', 'Estimated pay (SEK)'].join(',')
	];
	for (const row of rows) {
		lines.push(
			[
				escape(row.name),
				escape(row.employeeCode),
				escape(row.branchName),
				row.days,
				(row.minutes / 60).toFixed(2),
				(row.overtimeMinutes / 60).toFixed(2),
				row.lateCount,
				row.hourlyRate ?? '',
				row.pay ?? ''
			].join(',')
		);
	}
	return lines.join('\n');
}
