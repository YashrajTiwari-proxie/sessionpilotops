import { fail, redirect } from '@sveltejs/kit';
import type { Actions, PageServerLoad } from './$types';
import { loadOwnProfile } from '$lib/server/profile';

export const load: PageServerLoad = async ({ parent }) => {
	const { profile } = await parent();
	if (profile && !['owner', 'ops_manager', 'manager'].includes(profile.role)) {
		redirect(303, '/training');
	}
	return {};
};

interface LessonInput {
	title: string;
	video_url: string;
}

export const actions: Actions = {
	default: async ({ request, locals: { supabase, user } }) => {
		const profile = await loadOwnProfile(supabase, user);
		const formData = await request.formData();
		const title = String(formData.get('title') ?? '').trim();
		const description = String(formData.get('description') ?? '').trim();
		const lessonsJson = String(formData.get('lessonsJson') ?? '[]');

		if (!title) return fail(400, { error: 'Title is required.' });
		if (!user || !profile?.restaurant_id) return fail(401, { error: 'Not authenticated.' });

		let lessons: LessonInput[] = [];
		try {
			lessons = JSON.parse(lessonsJson);
		} catch {
			return fail(400, { error: 'Invalid lessons.' });
		}
		lessons = lessons.filter((l) => l.title?.trim() && l.video_url?.trim());
		if (lessons.length === 0) {
			return fail(400, { error: 'Add at least one lesson with a title and video URL.' });
		}

		const { data: course, error: insertError } = await supabase
			.from('courses')
			.insert({ restaurant_id: profile.restaurant_id, title, description: description || null, created_by: user.id })
			.select()
			.single();

		if (insertError || !course) {
			return fail(400, { error: insertError?.message ?? 'Failed to create course.' });
		}

		const { error: lessonsError } = await supabase.from('course_lessons').insert(
			lessons.map((l, index) => ({
				course_id: course.id,
				title: l.title.trim(),
				video_url: l.video_url.trim(),
				sort_order: index
			}))
		);

		if (lessonsError) {
			return fail(400, { error: lessonsError.message });
		}

		redirect(303, `/training/${course.id}`);
	}
};
