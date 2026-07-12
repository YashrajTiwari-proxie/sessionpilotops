import { fail, redirect } from '@sveltejs/kit';
import type { Actions, PageServerLoad } from './$types';
import { loadOwnProfile } from '$lib/server/profile';

export const load: PageServerLoad = async ({ locals: { supabase }, parent }) => {
	const { profile } = await parent();
	if (profile && !['owner', 'ops_manager', 'manager'].includes(profile.role)) {
		redirect(303, '/checklists');
	}
	const [branchesRes, templatesRes] = await Promise.all([
		supabase.from('branches').select('id, name').eq('restaurant_id', profile?.restaurant_id ?? ''),
		supabase.from('task_templates').select('id, title').eq('restaurant_id', profile?.restaurant_id ?? '').order('title')
	]);
	return { branches: branchesRes.data ?? [], taskTemplates: templatesRes.data ?? [] };
};

interface ItemInput {
	mode: 'new' | 'existing';
	taskTemplateId: string;
	label: string;
	item_type: string;
}

export const actions: Actions = {
	default: async ({ request, locals: { supabase, user } }) => {
		const profile = await loadOwnProfile(supabase, user);
		const formData = await request.formData();
		const title = String(formData.get('title') ?? '').trim();
		const type = String(formData.get('type') ?? 'custom');
		const branchId = String(formData.get('branchId') ?? '');
		const isRecurring = formData.get('isRecurring') === 'on';
		const recurrenceDays = formData.getAll('recurrenceDays').map(Number);
		const defaultDueTime = String(formData.get('defaultDueTime') ?? '');
		const itemsJson = String(formData.get('itemsJson') ?? '[]');

		if (!title || !branchId) {
			return fail(400, { error: 'Title and branch are required.' });
		}
		if (!user || !profile?.restaurant_id) {
			return fail(401, { error: 'Not authenticated.' });
		}

		let items: ItemInput[] = [];
		try {
			items = JSON.parse(itemsJson);
		} catch {
			return fail(400, { error: 'Invalid items.' });
		}
		items = items.filter((i) => i.label?.trim());
		if (items.length === 0) {
			return fail(400, { error: 'Add at least one checklist item.' });
		}

		const { data: checklist, error: insertError } = await supabase
			.from('checklists')
			.insert({
				branch_id: branchId,
				title,
				type,
				is_recurring: isRecurring,
				recurrence_days: isRecurring && recurrenceDays.length > 0 ? recurrenceDays : null,
				default_due_time: isRecurring && defaultDueTime ? defaultDueTime : null,
				created_by: user.id
			})
			.select()
			.single();

		if (insertError || !checklist) {
			return fail(400, { error: insertError?.message ?? 'Failed to create checklist.' });
		}

		// Every checklist item is backed by a task template - reuse the picked one,
		// or create a new reusable template on the fly (this is what makes tasks
		// composable across checklists/routines).
		const resolvedItems: { label: string; item_type: string; task_template_id: string }[] = [];
		for (const item of items) {
			let templateId = item.taskTemplateId;
			if (item.mode !== 'existing' || !templateId) {
				const { data: template, error: templateError } = await supabase
					.from('task_templates')
					.insert({ restaurant_id: profile.restaurant_id, title: item.label.trim(), created_by: user.id })
					.select()
					.single();
				if (templateError || !template) {
					return fail(400, { error: templateError?.message ?? 'Failed to create task template.' });
				}
				templateId = template.id;
			}
			resolvedItems.push({ label: item.label.trim(), item_type: item.item_type, task_template_id: templateId });
		}

		const { error: itemsError } = await supabase.from('checklist_items').insert(
			resolvedItems.map((item, index) => ({
				checklist_id: checklist.id,
				label: item.label,
				item_type: item.item_type,
				task_template_id: item.task_template_id,
				sort_order: index
			}))
		);

		if (itemsError) {
			return fail(400, { error: itemsError.message });
		}

		redirect(303, `/checklists/${checklist.id}`);
	}
};
