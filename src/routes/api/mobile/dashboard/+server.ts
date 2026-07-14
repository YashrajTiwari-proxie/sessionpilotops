import { json } from '@sveltejs/kit';
import type { RequestHandler } from './$types';
import { loadMyTasks } from '$lib/server/tasks';
import { loadMyChecklistRuns } from '$lib/server/checklists';
import { loadAnnouncements } from '$lib/server/announcements';
import { loadMyCourses } from '$lib/server/training';
import { loadMyAttendance } from '$lib/server/attendanceHistory';

/**
 * Mobile's home screen - one aggregate call over data every role already has
 * an endpoint for, rather than the web dashboard's manager KPI view (payroll,
 * inventory, schedule gaps, AI briefing), which would need a lot of new
 * backend surface the mobile app doesn't have yet.
 */
export const GET: RequestHandler = async ({ locals: { supabase, user } }) => {
	if (!user) return json({ error: 'Not authenticated' }, { status: 401 });

	const { data: profile } = await supabase.from('profiles').select('*').eq('id', user.id).single();

	const [tasksData, checklistsData, announcementsData, trainingData, attendanceData] = await Promise.all([
		loadMyTasks(supabase, user),
		loadMyChecklistRuns(supabase, user),
		loadAnnouncements(supabase, user, profile),
		loadMyCourses(supabase, user),
		loadMyAttendance(supabase, user, profile)
	]);

	return json({
		profile,
		tasks: tasksData.tasks,
		checklists: {
			overdue: checklistsData.overdueRuns,
			dueToday: checklistsData.dueTodayRuns
		},
		announcements: announcementsData.announcements.slice(0, 3),
		courses: trainingData.myCourses,
		attendance: {
			openRecord: attendanceData.openRecord,
			checkinMethod: attendanceData.checkinMethod,
			weekMinutes: attendanceData.weekMinutes,
			weekDays: attendanceData.weekDays
		}
	});
};
