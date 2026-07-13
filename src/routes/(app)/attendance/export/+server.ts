import { error } from '@sveltejs/kit';
import type { RequestHandler } from './$types';
import { loadOwnProfile } from '$lib/server/profile';

function escapeCsv(value: string): string {
	if (/[",\n]/.test(value)) return `"${value.replace(/"/g, '""')}"`;
	return value;
}

export const GET: RequestHandler = async ({ url, locals: { supabase, user } }) => {
	const profile = await loadOwnProfile(supabase, user);
	if (!profile || !['owner', 'ops_manager', 'manager', 'supervisor'].includes(profile.role)) {
		error(403, 'Only managers can export attendance.');
	}

	const start = url.searchParams.get('start') ?? '';
	const end = url.searchParams.get('end') ?? '';
	const branchId = url.searchParams.get('branch') ?? '';

	let query = supabase
		.from('attendance')
		.select('*, profiles(full_name, employee_code), branches(name)')
		.order('clock_in', { ascending: true });

	if (start) query = query.gte('clock_in', `${start}T00:00:00`);
	if (end) {
		const endBoundary = new Date(`${end}T00:00:00`);
		endBoundary.setDate(endBoundary.getDate() + 1);
		query = query.lt('clock_in', endBoundary.toISOString());
	}
	if (branchId) query = query.eq('branch_id', branchId);

	const { data } = await query;
	const rows = data ?? [];

	const header = ['Employee', 'Employee Code', 'Branch', 'Date', 'Clock In', 'Clock Out', 'Duration (hrs)', 'Status'];
	const lines = [header.join(',')];
	for (const r of rows) {
		const clockIn = new Date(r.clock_in);
		const clockOut = r.clock_out ? new Date(r.clock_out) : null;
		const durationHrs = clockOut ? ((clockOut.getTime() - clockIn.getTime()) / 3600000).toFixed(2) : '';
		const emp = Array.isArray(r.profiles) ? r.profiles[0] : r.profiles;
		const branch = Array.isArray(r.branches) ? r.branches[0] : r.branches;
		lines.push(
			[
				escapeCsv(emp?.full_name ?? ''),
				escapeCsv(emp?.employee_code ?? ''),
				escapeCsv(branch?.name ?? ''),
				clockIn.toISOString().slice(0, 10),
				clockIn.toTimeString().slice(0, 5),
				clockOut ? clockOut.toTimeString().slice(0, 5) : 'In progress',
				durationHrs,
				r.status
			].join(',')
		);
	}

	const filename = `attendance-report-${start || 'all'}-to-${end || 'now'}.csv`;
	return new Response(lines.join('\n'), {
		headers: {
			'content-type': 'text/csv; charset=utf-8',
			'content-disposition': `attachment; filename="${filename}"`
		}
	});
};
