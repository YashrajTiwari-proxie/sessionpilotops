import { error, fail } from '@sveltejs/kit';
import type { Actions, PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ params, locals: { supabase }, parent }) => {
	const { profile } = await parent();

	const { data: checklist } = await supabase
		.from('checklists')
		.select('*, checklist_items(*), branches(id, name)')
		.eq('id', params.id)
		.order('sort_order', { referencedTable: 'checklist_items' })
		.maybeSingle();

	if (!checklist) {
		error(404, 'Checklist not found.');
	}

	const { data: employees } = await supabase.from('profiles').select('id, full_name').eq('branch_id', checklist.branch_id);

	const canManage = profile && ['owner', 'ops_manager', 'manager'].includes(profile.role);

	return { checklist, employees: employees ?? [], canManage };
};

export const actions: Actions = {
	assignRun: async ({ request, params, locals: { supabase } }) => {
		const formData = await request.formData();
		const assignedTo = String(formData.get('assignedTo') ?? '');
		const dueAt = String(formData.get('dueAt') ?? '');
		const branchId = String(formData.get('branchId') ?? '');

		const { error: insertError } = await supabase.from('checklist_runs').insert({
			checklist_id: params.id,
			branch_id: branchId,
			assigned_to: assignedTo || null,
			due_at: dueAt || null
		});

		if (insertError) return fail(400, { error: insertError.message });
		return { success: true };
	},

	generateRuns: async ({ request, params, locals: { supabase } }) => {
		const formData = await request.formData();
		const startDate = String(formData.get('startDate') ?? '');
		const endDate = String(formData.get('endDate') ?? '');

		if (!startDate || !endDate) {
			return fail(400, { error: 'Start and end date are required.' });
		}

		const { data: checklist } = await supabase.from('checklists').select('*').eq('id', params.id).single();
		if (!checklist) return fail(404, { error: 'Checklist not found.' });

		const recurrenceDays: number[] | null = checklist.recurrence_days;
		const dueTime = checklist.default_due_time ?? '23:59:00';

		const candidateDates: string[] = [];
		const cursor = new Date(`${startDate}T00:00:00`);
		const end = new Date(`${endDate}T00:00:00`);
		while (cursor <= end) {
			const dow = cursor.getDay();
			if (!recurrenceDays || recurrenceDays.length === 0 || recurrenceDays.includes(dow)) {
				candidateDates.push(
					`${cursor.getFullYear()}-${String(cursor.getMonth() + 1).padStart(2, '0')}-${String(cursor.getDate()).padStart(2, '0')}`
				);
			}
			cursor.setDate(cursor.getDate() + 1);
		}

		if (candidateDates.length === 0) {
			return fail(400, { error: 'No matching days in that range.' });
		}

		const { data: existingRuns } = await supabase
			.from('checklist_runs')
			.select('run_date')
			.eq('checklist_id', params.id)
			.gte('run_date', startDate)
			.lte('run_date', endDate);
		const existingDates = new Set((existingRuns ?? []).map((r) => r.run_date));

		const newDates = candidateDates.filter((d) => !existingDates.has(d));
		if (newDates.length === 0) {
			return { success: true, generated: 0 };
		}

		const { error: insertError } = await supabase.from('checklist_runs').insert(
			newDates.map((d) => ({
				checklist_id: params.id,
				branch_id: checklist.branch_id,
				run_date: d,
				due_at: `${d}T${dueTime}`,
				status: 'pending'
			}))
		);

		if (insertError) return fail(400, { error: insertError.message });
		return { success: true, generated: newDates.length };
	}
};
