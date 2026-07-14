import type { SupabaseClient, User } from '@supabase/supabase-js';

/** Mobile's self-service view: courses assigned via the caller's job role(s), not the manager-facing course library/editor. */
export async function loadMyCourses(supabase: SupabaseClient, user: User | null) {
	if (!user) return { myCourses: [] };

	const { data: allCourses } = await supabase.from('courses').select('id, title, description').order('title');

	const { data: roles } = await supabase.from('employee_job_roles').select('job_role_id').eq('profile_id', user.id);
	const roleIds = (roles ?? []).map((r) => r.job_role_id);

	let respIds: string[] = [];
	if (roleIds.length > 0) {
		const { data: resp } = await supabase.from('job_role_responsibilities').select('responsibility_id').in('job_role_id', roleIds);
		respIds = (resp ?? []).map((r) => r.responsibility_id);
	}

	let courseIds: string[] = [];
	if (respIds.length > 0) {
		const { data: rc } = await supabase.from('responsibility_courses').select('course_id').in('responsibility_id', respIds);
		courseIds = [...new Set((rc ?? []).map((r) => r.course_id))];
	}
	const myCourseIds = new Set(courseIds);

	const myCourses = (allCourses ?? []).filter((c) => myCourseIds.has(c.id));

	const myCoursesWithProgress = await Promise.all(
		myCourses.map(async (course) => {
			const { data: lessons } = await supabase.from('course_lessons').select('id').eq('course_id', course.id);
			const lessonIds = (lessons ?? []).map((l) => l.id);
			let completed = 0;
			if (lessonIds.length > 0) {
				const { count } = await supabase
					.from('course_lesson_progress')
					.select('id', { count: 'exact', head: true })
					.eq('profile_id', user.id)
					.in('lesson_id', lessonIds);
				completed = count ?? 0;
			}
			return { ...course, totalLessons: lessonIds.length, completedLessons: completed };
		})
	);

	return { myCourses: myCoursesWithProgress };
}

export async function loadCourseDetail(supabase: SupabaseClient, user: User | null, courseId: string) {
	const { data: course } = await supabase.from('courses').select('*').eq('id', courseId).maybeSingle();
	if (!course) return null;

	const { data: lessons } = await supabase.from('course_lessons').select('*').eq('course_id', courseId).order('sort_order');

	const { data: progress } = user ? await supabase.from('course_lesson_progress').select('lesson_id').eq('profile_id', user.id) : { data: [] };
	const completedLessonIds = new Set((progress ?? []).map((p) => p.lesson_id));

	return { course, lessons: lessons ?? [], completedLessonIds: [...completedLessonIds] };
}

export type LessonActionResult = { success: true } | { error: string; status: number };

export async function markLessonComplete(supabase: SupabaseClient, user: User | null, lessonId: string): Promise<LessonActionResult> {
	if (!user) return { error: 'Not authenticated.', status: 401 };
	const { error: insertError } = await supabase.from('course_lesson_progress').insert({ lesson_id: lessonId, profile_id: user.id });
	if (insertError && insertError.code !== '23505') return { error: insertError.message, status: 400 };
	return { success: true };
}

export async function unmarkLessonComplete(supabase: SupabaseClient, user: User | null, lessonId: string): Promise<LessonActionResult> {
	if (!user) return { error: 'Not authenticated.', status: 401 };
	const { error: deleteError } = await supabase.from('course_lesson_progress').delete().eq('lesson_id', lessonId).eq('profile_id', user.id);
	if (deleteError) return { error: deleteError.message, status: 400 };
	return { success: true };
}
