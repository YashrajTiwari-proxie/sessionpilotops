import type { SupabaseClient, User } from '@supabase/supabase-js';

/** Mobile's self-service view: only tasks assigned to the caller, not the full restaurant list the manager-facing web page loads. */
export async function loadMyTasks(supabase: SupabaseClient, user: User | null) {
	if (!user) return { tasks: [] };

	const { data: allTasks } = await supabase
		.from('tasks')
		.select('*, profiles!tasks_assigned_to_fkey(full_name)')
		.eq('assigned_to', user.id)
		.order('deadline', { ascending: true });

	const tasks = allTasks ?? [];
	const subtasksByParent = new Map<string, typeof tasks>();
	for (const t of tasks) {
		if (!t.parent_task_id) continue;
		const list = subtasksByParent.get(t.parent_task_id) ?? [];
		list.push(t);
		subtasksByParent.set(t.parent_task_id, list);
	}
	const topLevelTasks = tasks.filter((t) => !t.parent_task_id).map((t) => ({ ...t, subtasks: subtasksByParent.get(t.id) ?? [] }));

	return { tasks: topLevelTasks };
}

export type TaskActionResult = { success: true } | { error: string; status: number };

export async function updateTaskStatus(supabase: SupabaseClient, id: string, status: string): Promise<TaskActionResult> {
	if (!id) return { error: 'Missing task.', status: 400 };
	const { error: updateError } = await supabase.from('tasks').update({ status }).eq('id', id);
	if (updateError) return { error: updateError.message, status: 400 };
	return { success: true };
}
