import { fail } from '@sveltejs/kit';
import type { Actions, PageServerLoad } from './$types';
import { loadOwnProfile } from '$lib/server/profile';

const MANAGE_ROLES = ['owner', 'ops_manager', 'manager', 'supervisor'];

export const load: PageServerLoad = async ({ locals: { supabase, user }, parent }) => {
	const { profile } = await parent();
	const isManager = Boolean(profile && MANAGE_ROLES.includes(profile.role));

	const empty = {
		isManager,
		tasks: [],
		myRuns: [],
		myCourses: [],
		openAttendance: null,
		checkinMethod: 'pin' as 'pin' | 'qr',
		presentCount: 0,
		presentEmployees: [],
		criticalTemps: [],
		lowStock: [],
		checklistStats: { total: 0, completed: 0 },
		lastSummary: null,
		announcements: [] as { id: string; title: string; body: string | null; pinned: boolean; created_at: string }[],
		openIncidents: 0
	};

	if (!profile?.restaurant_id || !user) {
		return empty;
	}

	const startOfDay = new Date();
	startOfDay.setHours(0, 0, 0, 0);
	const todayIso = startOfDay.toISOString();
	const todayDate = todayIso.slice(0, 10);

	const { data: announcements } = await supabase
		.from('announcements')
		.select('id, title, body, pinned, created_at')
		.order('pinned', { ascending: false })
		.order('created_at', { ascending: false })
		.limit(3);
	empty.announcements = announcements ?? [];

	if (isManager) {
		// RLS scopes every query to the caller's restaurant/branch.
		const [tasksRes, attendanceRes, tempRes, invRes, runsRes, summaryRes, incidentsRes] = await Promise.all([
			supabase.from('tasks').select('*').order('deadline', { ascending: true }).limit(20),
			supabase.from('attendance').select('id, profile_id, profiles(full_name)').is('clock_out', null),
			supabase
				.from('temperature_logs')
				.select('*')
				.eq('is_critical', true)
				.gte('created_at', todayIso)
				.order('created_at', { ascending: false }),
			supabase.from('inventory_items').select('*'),
			supabase.from('checklist_runs').select('status').eq('run_date', todayDate),
			supabase.from('ai_summaries').select('*').order('generated_at', { ascending: false }).limit(1).maybeSingle(),
			supabase.from('incidents').select('id', { count: 'exact', head: true }).neq('status', 'resolved')
		]);

		const lowStock = (invRes.data ?? []).filter((item) => item.current_stock <= item.min_stock);
		const presentEmployees = (attendanceRes.data ?? []).map((a) => {
			const p = Array.isArray(a.profiles) ? a.profiles[0] : a.profiles;
			return { id: a.id, fullName: p?.full_name ?? 'Employee' };
		});
		const todayRuns = runsRes.data ?? [];

		return {
			...empty,
			tasks: tasksRes.data ?? [],
			presentCount: presentEmployees.length,
			presentEmployees,
			criticalTemps: tempRes.data ?? [],
			lowStock,
			checklistStats: {
				total: todayRuns.length,
				completed: todayRuns.filter((r) => r.status === 'completed').length
			},
			lastSummary: summaryRes.data ?? null,
			openIncidents: incidentsRes.count ?? 0
		};
	}

	// Employee "My Day" view
	const [myTasksRes, myRunsRes, openAttendanceRes, myRolesRes, branchRes] = await Promise.all([
		supabase.from('tasks').select('*').eq('assigned_to', user.id).neq('status', 'completed').order('deadline', { ascending: true }).limit(10),
		supabase
			.from('checklist_runs')
			.select('*, checklists(title)')
			.eq('assigned_to', user.id)
			.neq('status', 'completed')
			.order('due_at', { ascending: true })
			.limit(10),
		supabase.from('attendance').select('*').eq('profile_id', user.id).is('clock_out', null).maybeSingle(),
		supabase.from('employee_job_roles').select('job_role_id').eq('profile_id', user.id),
		profile.branch_id ? supabase.from('branches').select('checkin_method').eq('id', profile.branch_id).maybeSingle() : Promise.resolve({ data: null })
	]);

	// job roles -> responsibilities -> courses, with lesson progress
	let myCourses: { id: string; title: string; totalLessons: number; completedLessons: number }[] = [];
	const roleIds = (myRolesRes.data ?? []).map((r) => r.job_role_id);
	if (roleIds.length > 0) {
		const { data: resp } = await supabase.from('job_role_responsibilities').select('responsibility_id').in('job_role_id', roleIds);
		const respIds = (resp ?? []).map((r) => r.responsibility_id);
		if (respIds.length > 0) {
			const { data: rc } = await supabase
				.from('responsibility_courses')
				.select('course_id, courses(id, title)')
				.in('responsibility_id', respIds);
			const seen = new Set<string>();
			for (const row of rc ?? []) {
				const course = (Array.isArray(row.courses) ? row.courses[0] : row.courses) as { id: string; title: string } | null;
				if (!course || seen.has(course.id)) continue;
				seen.add(course.id);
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
				myCourses.push({ id: course.id, title: course.title, totalLessons: lessonIds.length, completedLessons: completed });
			}
		}
	}

	return {
		...empty,
		tasks: myTasksRes.data ?? [],
		myRuns: myRunsRes.data ?? [],
		myCourses,
		openAttendance: openAttendanceRes.data ?? null,
		checkinMethod: (branchRes.data?.checkin_method ?? 'pin') as 'pin' | 'qr'
	};
};

export const actions: Actions = {
	clockIn: async ({ locals: { supabase, user } }) => {
		const profile = await loadOwnProfile(supabase, user);
		if (!user || !profile?.branch_id) {
			return fail(400, { error: 'You need to be assigned to a branch before you can clock in. Ask your manager.' });
		}

		const { data: branch } = await supabase.from('branches').select('checkin_method').eq('id', profile.branch_id).single();
		if (branch?.checkin_method === 'qr') {
			return fail(400, { error: 'This branch uses QR check-in - scan the code displayed at your branch to clock in.' });
		}

		const { error: insertError } = await supabase.from('attendance').insert({
			profile_id: user.id,
			branch_id: profile.branch_id,
			clock_in: new Date().toISOString(),
			method: 'pin',
			status: 'normal'
		});

		if (insertError) return fail(400, { error: insertError.message });
		return { success: true };
	},

	clockOut: async ({ request, locals: { supabase, user } }) => {
		const profile = await loadOwnProfile(supabase, user);
		if (profile?.branch_id) {
			const { data: branch } = await supabase.from('branches').select('checkin_method').eq('id', profile.branch_id).single();
			if (branch?.checkin_method === 'qr') {
				return fail(400, { error: 'This branch uses QR check-in - scan the code displayed at your branch to clock out.' });
			}
		}

		const formData = await request.formData();
		const id = String(formData.get('id') ?? '');

		const { error: updateError } = await supabase.from('attendance').update({ clock_out: new Date().toISOString() }).eq('id', id);
		if (updateError) return fail(400, { error: updateError.message });
		return { success: true };
	}
};
