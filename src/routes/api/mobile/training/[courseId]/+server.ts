import { json } from '@sveltejs/kit';
import type { RequestHandler } from './$types';
import { loadCourseDetail, markLessonComplete, unmarkLessonComplete } from '$lib/server/training';

export const GET: RequestHandler = async ({ params, locals: { supabase, user } }) => {
	if (!user) return json({ error: 'Not authenticated' }, { status: 401 });

	const data = await loadCourseDetail(supabase, user, params.courseId);
	if (!data) return json({ error: 'Course not found.' }, { status: 404 });
	return json(data);
};

export const POST: RequestHandler = async ({ request, locals: { supabase, user } }) => {
	if (!user) return json({ error: 'Not authenticated' }, { status: 401 });

	const body = await request.json().catch(() => ({}) as Record<string, unknown>);
	const lessonId = String(body?.lessonId ?? '');
	const complete = body?.complete !== false;

	const result = complete ? await markLessonComplete(supabase, user, lessonId) : await unmarkLessonComplete(supabase, user, lessonId);
	if ('error' in result) return json({ error: result.error }, { status: result.status });
	return json({ success: true });
};
