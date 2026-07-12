import type { PageServerLoad } from './$types';
import { loadPayroll, resolvePeriod } from '$lib/server/payroll';

const MANAGE_ROLES = ['owner', 'ops_manager', 'manager'];

export const load: PageServerLoad = async ({ url, locals: { supabase, user }, parent }) => {
	const { profile } = await parent();
	const canManage = Boolean(profile && MANAGE_ROLES.includes(profile.role));

	const { period, start, end } = resolvePeriod(url.searchParams.get('period') ?? 'this_week');
	const branchId = url.searchParams.get('branch') ?? '';

	const [{ rows, entries }, branchesRes] = await Promise.all([
		loadPayroll(supabase, {
			start,
			end,
			profileId: canManage ? undefined : (user?.id ?? ''),
			branchId: branchId || undefined
		}),
		canManage
			? supabase.from('branches').select('id, name').order('name')
			: Promise.resolve({ data: [] as { id: string; name: string }[] })
	]);

	const totals = rows.reduce(
		(acc, row) => {
			acc.minutes += row.minutes;
			acc.overtimeMinutes += row.overtimeMinutes;
			if (row.pay !== null) acc.pay += row.pay;
			if (row.onShiftNow) acc.onShiftNow += 1;
			return acc;
		},
		{ minutes: 0, overtimeMinutes: 0, pay: 0, onShiftNow: 0 }
	);

	return {
		canManage,
		period,
		branchId,
		rangeStart: start.toISOString(),
		rangeEnd: end.toISOString(),
		rows,
		entries: canManage ? [] : entries,
		branches: branchesRes.data ?? [],
		totals,
		myRate: profile?.hourly_rate ?? null
	};
};
