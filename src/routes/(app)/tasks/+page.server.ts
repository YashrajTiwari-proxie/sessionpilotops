import { fail } from '@sveltejs/kit';
import type { Actions, PageServerLoad } from './$types';
import { loadOwnProfile } from '$lib/server/profile';
import { updateTaskStatus } from '$lib/server/tasks';

export const load: PageServerLoad = async ({ locals: { supabase }, parent }) => {
	const { profile } = await parent();

	const [tasksRes, employeesRes] = await Promise.all([
		supabase.from('tasks').select('*, profiles!tasks_assigned_to_fkey(full_name)').order('deadline', { ascending: true }),
		supabase.from('profiles').select('id, full_name').eq('restaurant_id', profile?.restaurant_id ?? '')
	]);

	const canManage = profile && ['owner', 'ops_manager', 'manager'].includes(profile.role);

	const allTasks = tasksRes.data ?? [];
	const subtasksByParent = new Map<string, typeof allTasks>();
	for (const t of allTasks) {
		if (!t.parent_task_id) continue;
		const list = subtasksByParent.get(t.parent_task_id) ?? [];
		list.push(t);
		subtasksByParent.set(t.parent_task_id, list);
	}
	const topLevelTasks = allTasks
		.filter((t) => !t.parent_task_id)
		.map((t) => ({ ...t, subtasks: subtasksByParent.get(t.id) ?? [] }));

	return { tasks: topLevelTasks, employees: employeesRes.data ?? [], canManage };
};

export const actions: Actions = {
	createTask: async ({ request, locals: { supabase, user } }) => {
		const profile = await loadOwnProfile(supabase, user);
		const formData = await request.formData();
		const title = String(formData.get('title') ?? '').trim();
		const description = String(formData.get('description') ?? '').trim();
		const assignedTo = String(formData.get('assignedTo') ?? '');
		const priority = String(formData.get('priority') ?? 'medium');
		const deadline = String(formData.get('deadline') ?? '');
		const category = String(formData.get('category') ?? '').trim();
		const parentTaskId = String(formData.get('parentTaskId') ?? '').trim();

		if (!title) return fail(400, { error: 'Title is required.' });
		if (!profile?.restaurant_id || !user) return fail(400, { error: 'No restaurant found.' });

		const { error: insertError } = await supabase.from('tasks').insert({
			restaurant_id: profile.restaurant_id,
			branch_id: profile.branch_id,
			title,
			description: description || null,
			assigned_to: assignedTo || null,
			priority,
			deadline: deadline || null,
			category: category || null,
			parent_task_id: parentTaskId || null,
			created_by: user.id
		});

		if (insertError) return fail(400, { error: insertError.message });
		return { success: true };
	},

	updateStatus: async ({ request, locals: { supabase } }) => {
		const formData = await request.formData();
		const id = String(formData.get('id') ?? '');
		const status = String(formData.get('status') ?? '');

		const result = await updateTaskStatus(supabase, id, status);
		if ('error' in result) return fail(result.status, { error: result.error });
		return { success: true };
	},

	deleteTask: async ({ request, locals: { supabase } }) => {
		const formData = await request.formData();
		const id = String(formData.get('id') ?? '');
		const { error: deleteError } = await supabase.from('tasks').delete().eq('id', id);
		if (deleteError) return fail(400, { error: deleteError.message });
		return { success: true };
	}
};
