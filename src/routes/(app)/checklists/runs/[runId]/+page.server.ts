import { error, fail, redirect } from '@sveltejs/kit';
import type { Actions, PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ params, locals: { supabase } }) => {
	const { data: run } = await supabase
		.from('checklist_runs')
		.select('*, checklists(*, checklist_items(*), branches(id, name, restaurant_id)), profiles(full_name)')
		.eq('id', params.runId)
		.maybeSingle();

	if (!run) {
		error(404, 'Checklist run not found.');
	}

	run.checklists.checklist_items.sort((a: { sort_order: number }, b: { sort_order: number }) => a.sort_order - b.sort_order);

	const { data: responses } = await supabase.from('checklist_responses').select('*').eq('run_id', params.runId);

	return { run, responses: responses ?? [] };
};

export const actions: Actions = {
	submitRun: async ({ request, params, locals: { supabase } }) => {
		const formData = await request.formData();

		const { data: run } = await supabase
			.from('checklist_runs')
			.select('*, checklists(id, branch_id, checklist_items(*), branches(restaurant_id))')
			.eq('id', params.runId)
			.single();

		if (!run) return fail(404, { error: 'Run not found.' });

		await supabase.from('checklist_responses').delete().eq('run_id', params.runId);

		const rows: {
			run_id: string;
			item_id: string;
			value_json: Record<string, unknown>;
			photo_path: string | null;
		}[] = [];

		for (const item of run.checklists.checklist_items) {
			const fieldName = `item_${item.id}`;

			if (item.item_type === 'image' || item.item_type === 'video') {
				const file = formData.get(fieldName) as File | null;
				let photoPath: string | null = null;
				if (file && file.size > 0) {
					const path = `${run.checklists.branches.restaurant_id}/${run.checklist_id}/${params.runId}/${item.id}-${file.name}`;
					const { error: uploadError } = await supabase.storage.from('checklist-media').upload(path, file, { upsert: true });
					if (!uploadError) photoPath = path;
				}
				rows.push({ run_id: params.runId, item_id: item.id, value_json: {}, photo_path: photoPath });
			} else {
				const value = String(formData.get(fieldName) ?? '');
				rows.push({ run_id: params.runId, item_id: item.id, value_json: { value }, photo_path: null });
			}
		}

		if (rows.length > 0) {
			const { error: insertError } = await supabase.from('checklist_responses').insert(rows);
			if (insertError) return fail(400, { error: insertError.message });
		}

		const { error: updateError } = await supabase
			.from('checklist_runs')
			.update({ status: 'completed', completed_at: new Date().toISOString() })
			.eq('id', params.runId);

		if (updateError) return fail(400, { error: updateError.message });

		redirect(303, '/checklists');
	}
};
