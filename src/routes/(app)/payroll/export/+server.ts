import { error } from '@sveltejs/kit';
import type { RequestHandler } from './$types';
import { loadOwnProfile } from '$lib/server/profile';
import { loadPayroll, payrollCsv, resolvePeriod } from '$lib/server/payroll';

export const GET: RequestHandler = async ({ url, locals: { supabase, user } }) => {
	const profile = await loadOwnProfile(supabase, user);
	if (!profile || !['owner', 'ops_manager', 'manager'].includes(profile.role)) {
		error(403, 'Only managers can export payroll.');
	}

	const { period, start, end } = resolvePeriod(url.searchParams.get('period') ?? 'this_week');
	const branchId = url.searchParams.get('branch') ?? '';

	const { rows } = await loadPayroll(supabase, { start, end, branchId: branchId || undefined });
	const csv = payrollCsv(rows);
	const filename = `payroll-${period}-${start.toISOString().slice(0, 10)}.csv`;

	return new Response(csv, {
		headers: {
			'content-type': 'text/csv; charset=utf-8',
			'content-disposition': `attachment; filename="${filename}"`
		}
	});
};
