import { error, fail, redirect } from '@sveltejs/kit';
import type { Actions, PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ params, locals: { supabase, user }, parent }) => {
	const { profile } = await parent();

	const { data: course } = await supabase.from('courses').select('*').eq('id', params.id).maybeSingle();
	if (!course) {
		error(404, 'Course not found.');
	}

	const { data: lessons } = await supabase
		.from('course_lessons')
		.select('*')
		.eq('course_id', params.id)
		.order('sort_order');

	const { data: progress } = user
		? await supabase.from('course_lesson_progress').select('lesson_id').eq('profile_id', user.id)
		: { data: [] };
	const completedLessonIds = new Set((progress ?? []).map((p) => p.lesson_id));

	const canManage = profile && ['owner', 'ops_manager', 'manager'].includes(profile.role);

	return { course, lessons: lessons ?? [], completedLessonIds: [...completedLessonIds], canManage };
};

export const actions: Actions = {
	markComplete: async ({ request, locals: { supabase, user } }) => {
		if (!user) return fail(401, { error: 'Not authenticated.' });
		const formData = await request.formData();
		const lessonId = String(formData.get('lessonId') ?? '');

		const { error: insertError } = await supabase.from('course_lesson_progress').insert({ lesson_id: lessonId, profile_id: user.id });
		if (insertError && insertError.code !== '23505') {
			return fail(400, { error: insertError.message });
		}
		return { success: true };
	},

	unmarkComplete: async ({ request, locals: { supabase, user } }) => {
		if (!user) return fail(401, { error: 'Not authenticated.' });
		const formData = await request.formData();
		const lessonId = String(formData.get('lessonId') ?? '');

		const { error: deleteError } = await supabase
			.from('course_lesson_progress')
			.delete()
			.eq('lesson_id', lessonId)
			.eq('profile_id', user.id);
		if (deleteError) return fail(400, { error: deleteError.message });
		return { success: true };
	},

	addLesson: async ({ request, params, locals: { supabase } }) => {
		const formData = await request.formData();
		const title = String(formData.get('title') ?? '').trim();
		const videoUrl = String(formData.get('videoUrl') ?? '').trim();
		if (!title || !videoUrl) return fail(400, { error: 'Lesson title and video URL are required.' });

		const { count } = await supabase
			.from('course_lessons')
			.select('id', { count: 'exact', head: true })
			.eq('course_id', params.id);

		const { error: insertError } = await supabase
			.from('course_lessons')
			.insert({ course_id: params.id, title, video_url: videoUrl, sort_order: count ?? 0 });
		if (insertError) return fail(400, { error: insertError.message });
		return { success: true };
	},

	deleteLesson: async ({ request, locals: { supabase } }) => {
		const formData = await request.formData();
		const id = String(formData.get('id') ?? '');
		const { error: deleteError } = await supabase.from('course_lessons').delete().eq('id', id);
		if (deleteError) return fail(400, { error: deleteError.message });
		return { success: true };
	},

	deleteCourse: async ({ request, locals: { supabase } }) => {
		const formData = await request.formData();
		const id = String(formData.get('id') ?? '');
		const { error: deleteError } = await supabase.from('courses').delete().eq('id', id);
		if (deleteError) return fail(400, { error: deleteError.message });
		redirect(303, '/training');
	}
};
