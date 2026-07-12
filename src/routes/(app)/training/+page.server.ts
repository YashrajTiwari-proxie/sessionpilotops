import type { PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ locals: { supabase, user }, parent }) => {
	const { profile } = await parent();
	const canManage = profile && ['owner', 'ops_manager', 'manager'].includes(profile.role);

	const { data: allCourses } = await supabase.from('courses').select('id, title, description').order('title');

	let myCourseIds: Set<string>;
	if (canManage) {
		myCourseIds = new Set((allCourses ?? []).map((c) => c.id));
	} else if (user) {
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
		myCourseIds = new Set(courseIds);
	} else {
		myCourseIds = new Set();
	}

	const myCourses = (allCourses ?? []).filter((c) => myCourseIds.has(c.id));

	const myCoursesWithProgress = await Promise.all(
		myCourses.map(async (course) => {
			const { data: lessons } = await supabase.from('course_lessons').select('id').eq('course_id', course.id);
			const lessonIds = (lessons ?? []).map((l) => l.id);
			let completed = 0;
			if (lessonIds.length > 0 && user) {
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

	return {
		myCourses: myCoursesWithProgress,
		allCourses: canManage ? allCourses ?? [] : [],
		canManage
	};
};
