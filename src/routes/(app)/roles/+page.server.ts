import { fail, redirect } from '@sveltejs/kit';
import type { Actions, PageServerLoad } from './$types';
import { loadOwnProfile } from '$lib/server/profile';

const MANAGE_ROLES = ['owner', 'ops_manager', 'manager'];

export const load: PageServerLoad = async ({ locals: { supabase }, parent }) => {
	const { profile } = await parent();
	if (profile && !MANAGE_ROLES.includes(profile.role)) {
		redirect(303, '/dashboard');
	}

	const restaurantId = profile?.restaurant_id ?? '';

	const [jobRolesRes, responsibilitiesRes, checklistsRes, taskTemplatesRes, coursesRes] = await Promise.all([
		supabase
			.from('job_roles')
			.select('*, job_role_responsibilities(responsibility_id, responsibilities(id, name))')
			.eq('restaurant_id', restaurantId)
			.order('name'),
		supabase
			.from('responsibilities')
			.select(
				'*, responsibility_checklists(checklist_id, checklists(id, title)), responsibility_task_templates(task_template_id, task_templates(id, title)), responsibility_courses(course_id, courses(id, title))'
			)
			.eq('restaurant_id', restaurantId)
			.order('name'),
		supabase.from('checklists').select('id, title').order('title'),
		supabase.from('task_templates').select('id, title').eq('restaurant_id', restaurantId).order('title'),
		supabase.from('courses').select('id, title').eq('restaurant_id', restaurantId).order('title')
	]);

	return {
		jobRoles: jobRolesRes.data ?? [],
		responsibilities: responsibilitiesRes.data ?? [],
		allChecklists: checklistsRes.data ?? [],
		allTaskTemplates: taskTemplatesRes.data ?? [],
		allCourses: coursesRes.data ?? []
	};
};

export const actions: Actions = {
	createJobRole: async ({ request, locals: { supabase, user } }) => {
		const profile = await loadOwnProfile(supabase, user);
		const formData = await request.formData();
		const name = String(formData.get('name') ?? '').trim();
		if (!name) return fail(400, { error: 'Name is required.' });
		if (!profile?.restaurant_id) return fail(400, { error: 'No restaurant found.' });

		const { error: insertError } = await supabase.from('job_roles').insert({ restaurant_id: profile.restaurant_id, name });
		if (insertError) return fail(400, { error: insertError.message });
		return { success: true };
	},

	deleteJobRole: async ({ request, locals: { supabase } }) => {
		const formData = await request.formData();
		const id = String(formData.get('id') ?? '');
		const { error: deleteError } = await supabase.from('job_roles').delete().eq('id', id);
		if (deleteError) return fail(400, { error: deleteError.message });
		return { success: true };
	},

	linkResponsibility: async ({ request, locals: { supabase } }) => {
		const formData = await request.formData();
		const jobRoleId = String(formData.get('jobRoleId') ?? '');
		const responsibilityId = String(formData.get('responsibilityId') ?? '');
		if (!jobRoleId || !responsibilityId) return fail(400, { error: 'Choose a responsibility.' });

		const { error: insertError } = await supabase
			.from('job_role_responsibilities')
			.insert({ job_role_id: jobRoleId, responsibility_id: responsibilityId });
		if (insertError) return fail(400, { error: insertError.message });
		return { success: true };
	},

	unlinkResponsibility: async ({ request, locals: { supabase } }) => {
		const formData = await request.formData();
		const jobRoleId = String(formData.get('jobRoleId') ?? '');
		const responsibilityId = String(formData.get('responsibilityId') ?? '');
		const { error: deleteError } = await supabase
			.from('job_role_responsibilities')
			.delete()
			.eq('job_role_id', jobRoleId)
			.eq('responsibility_id', responsibilityId);
		if (deleteError) return fail(400, { error: deleteError.message });
		return { success: true };
	},

	createResponsibility: async ({ request, locals: { supabase, user } }) => {
		const profile = await loadOwnProfile(supabase, user);
		const formData = await request.formData();
		const name = String(formData.get('name') ?? '').trim();
		const description = String(formData.get('description') ?? '').trim();
		if (!name) return fail(400, { error: 'Name is required.' });
		if (!user || !profile?.restaurant_id) return fail(400, { error: 'No restaurant found.' });

		const { error: insertError } = await supabase
			.from('responsibilities')
			.insert({ restaurant_id: profile.restaurant_id, name, description: description || null, created_by: user.id });
		if (insertError) return fail(400, { error: insertError.message });
		return { success: true };
	},

	deleteResponsibility: async ({ request, locals: { supabase } }) => {
		const formData = await request.formData();
		const id = String(formData.get('id') ?? '');
		const { error: deleteError } = await supabase.from('responsibilities').delete().eq('id', id);
		if (deleteError) return fail(400, { error: deleteError.message });
		return { success: true };
	},

	linkChecklist: async ({ request, locals: { supabase } }) => {
		const formData = await request.formData();
		const responsibilityId = String(formData.get('responsibilityId') ?? '');
		const checklistId = String(formData.get('checklistId') ?? '');
		if (!responsibilityId || !checklistId) return fail(400, { error: 'Choose a checklist.' });

		const { error: insertError } = await supabase
			.from('responsibility_checklists')
			.insert({ responsibility_id: responsibilityId, checklist_id: checklistId });
		if (insertError) return fail(400, { error: insertError.message });
		return { success: true };
	},

	unlinkChecklist: async ({ request, locals: { supabase } }) => {
		const formData = await request.formData();
		const responsibilityId = String(formData.get('responsibilityId') ?? '');
		const checklistId = String(formData.get('checklistId') ?? '');
		const { error: deleteError } = await supabase
			.from('responsibility_checklists')
			.delete()
			.eq('responsibility_id', responsibilityId)
			.eq('checklist_id', checklistId);
		if (deleteError) return fail(400, { error: deleteError.message });
		return { success: true };
	},

	linkTaskTemplate: async ({ request, locals: { supabase, user } }) => {
		const profile = await loadOwnProfile(supabase, user);
		const formData = await request.formData();
		const responsibilityId = String(formData.get('responsibilityId') ?? '');
		let taskTemplateId = String(formData.get('taskTemplateId') ?? '');
		const newTitle = String(formData.get('newTaskTitle') ?? '').trim();

		if (!responsibilityId) return fail(400, { error: 'Missing responsibility.' });

		if (!taskTemplateId && newTitle) {
			if (!user || !profile?.restaurant_id) return fail(400, { error: 'No restaurant found.' });
			const { data: template, error: templateError } = await supabase
				.from('task_templates')
				.insert({ restaurant_id: profile.restaurant_id, title: newTitle, created_by: user.id })
				.select()
				.single();
			if (templateError || !template) return fail(400, { error: templateError?.message ?? 'Failed to create task.' });
			taskTemplateId = template.id;
		}

		if (!taskTemplateId) return fail(400, { error: 'Choose or create a task.' });

		const { error: insertError } = await supabase
			.from('responsibility_task_templates')
			.insert({ responsibility_id: responsibilityId, task_template_id: taskTemplateId });
		if (insertError) return fail(400, { error: insertError.message });
		return { success: true };
	},

	unlinkTaskTemplate: async ({ request, locals: { supabase } }) => {
		const formData = await request.formData();
		const responsibilityId = String(formData.get('responsibilityId') ?? '');
		const taskTemplateId = String(formData.get('taskTemplateId') ?? '');
		const { error: deleteError } = await supabase
			.from('responsibility_task_templates')
			.delete()
			.eq('responsibility_id', responsibilityId)
			.eq('task_template_id', taskTemplateId);
		if (deleteError) return fail(400, { error: deleteError.message });
		return { success: true };
	},

	linkCourse: async ({ request, locals: { supabase } }) => {
		const formData = await request.formData();
		const responsibilityId = String(formData.get('responsibilityId') ?? '');
		const courseId = String(formData.get('courseId') ?? '');
		if (!responsibilityId || !courseId) return fail(400, { error: 'Choose a course.' });

		const { error: insertError } = await supabase
			.from('responsibility_courses')
			.insert({ responsibility_id: responsibilityId, course_id: courseId });
		if (insertError) return fail(400, { error: insertError.message });
		return { success: true };
	},

	unlinkCourse: async ({ request, locals: { supabase } }) => {
		const formData = await request.formData();
		const responsibilityId = String(formData.get('responsibilityId') ?? '');
		const courseId = String(formData.get('courseId') ?? '');
		const { error: deleteError } = await supabase
			.from('responsibility_courses')
			.delete()
			.eq('responsibility_id', responsibilityId)
			.eq('course_id', courseId);
		if (deleteError) return fail(400, { error: deleteError.message });
		return { success: true };
	}
};
