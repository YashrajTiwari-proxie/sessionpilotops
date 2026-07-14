import type { SupabaseClient, User } from '@supabase/supabase-js';

/** Mobile's self-service view: runs assigned to the caller, not the manager-facing assignment/generation tools. */
export async function loadMyChecklistRuns(supabase: SupabaseClient, user: User | null) {
	if (!user) return { overdueRuns: [], dueTodayRuns: [], upcomingRuns: [], completedRuns: [] };

	const { data: allRuns } = await supabase
		.from('checklist_runs')
		.select('*, checklists(title, type, is_recurring), profiles(full_name)')
		.eq('assigned_to', user.id)
		.order('due_at', { ascending: true });

	const runs = allRuns ?? [];
	const todayStart = new Date();
	todayStart.setHours(0, 0, 0, 0);
	const todayEnd = new Date(todayStart.getTime() + 24 * 60 * 60 * 1000);

	const openRuns = runs.filter((r) => r.status !== 'completed');
	const completedRuns = runs.filter((r) => r.status === 'completed');

	const overdueRuns = openRuns.filter((r) => r.due_at && new Date(r.due_at) < todayStart);
	const dueTodayRuns = openRuns.filter((r) => r.due_at && new Date(r.due_at) >= todayStart && new Date(r.due_at) < todayEnd);
	const upcomingRuns = openRuns.filter((r) => !r.due_at || new Date(r.due_at) >= todayEnd);

	return {
		overdueRuns,
		dueTodayRuns,
		upcomingRuns,
		completedRuns: completedRuns.slice(0, 15)
	};
}

export async function loadChecklistRun(supabase: SupabaseClient, runId: string) {
	const { data: run } = await supabase
		.from('checklist_runs')
		.select('*, checklists(*, checklist_items(*), branches(id, name, restaurant_id)), profiles(full_name)')
		.eq('id', runId)
		.maybeSingle();

	if (!run) return null;

	run.checklists.checklist_items.sort((a: { sort_order: number }, b: { sort_order: number }) => a.sort_order - b.sort_order);

	const { data: responses } = await supabase.from('checklist_responses').select('*').eq('run_id', runId);

	return { run, responses: responses ?? [] };
}

export type ChecklistActionResult = { success: true } | { error: string; status: number };

// Media items carry a `photoPath` already uploaded by the client straight to
// the checklist-media bucket (same path convention the web action used to
// build server-side: `${restaurantId}/${checklistId}/${runId}/${itemId}-${filename}`),
// rather than raw file bytes proxied through this JSON endpoint.
export async function submitChecklistRun(
	supabase: SupabaseClient,
	runId: string,
	responses: { itemId: string; value?: string; photoPath?: string | null }[]
): Promise<ChecklistActionResult> {
	const { data: run } = await supabase
		.from('checklist_runs')
		.select('*, checklists(id, branch_id, checklist_items(*))')
		.eq('id', runId)
		.single();

	if (!run) return { error: 'Run not found.', status: 404 };

	await supabase.from('checklist_responses').delete().eq('run_id', runId);

	const itemsById = new Map(run.checklists.checklist_items.map((i: { id: string; item_type: string }) => [i.id, i]));

	const rows = responses.map((r) => {
		const item = itemsById.get(r.itemId) as { item_type: string } | undefined;
		if (item?.item_type === 'image' || item?.item_type === 'video') {
			return { run_id: runId, item_id: r.itemId, value_json: {}, photo_path: r.photoPath ?? null };
		}
		return { run_id: runId, item_id: r.itemId, value_json: { value: r.value ?? '' }, photo_path: null };
	});

	if (rows.length > 0) {
		const { error: insertError } = await supabase.from('checklist_responses').insert(rows);
		if (insertError) return { error: insertError.message, status: 400 };
	}

	const { error: updateError } = await supabase
		.from('checklist_runs')
		.update({ status: 'completed', completed_at: new Date().toISOString() })
		.eq('id', runId);
	if (updateError) return { error: updateError.message, status: 400 };

	return { success: true };
}
