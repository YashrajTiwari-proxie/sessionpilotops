import { fail } from '@sveltejs/kit';
import type { Actions, PageServerLoad } from './$types';
import { loadOwnProfile } from '$lib/server/profile';
import { loadPayroll, resolvePeriod } from '$lib/server/payroll';

const MANAGE_ROLES = ['owner', 'ops_manager', 'manager', 'supervisor'];

export const load: PageServerLoad = async ({ locals: { supabase, user }, parent }) => {
	const { profile, featureFlags } = await parent();
	const isManager = Boolean(profile && MANAGE_ROLES.includes(profile.role));

	const empty = {
		isManager,
		featureFlags,
		tasks: [] as any[],
		myRuns: [] as any[],
		myCourses: [] as { id: string; title: string; totalLessons: number; completedLessons: number }[],
		openAttendance: null as any,
		checkinMethod: 'pin' as 'pin' | 'qr',
		presentCount: 0,
		presentEmployees: [] as { id: string; fullName: string }[],
		criticalTemps: [] as any[],
		lowStock: [] as any[],
		checklistStats: { total: 0, completed: 0 },
		lastSummary: null as any,
		announcements: [] as { id: string; title: string; body: string | null; pinned: boolean; created_at: string }[],
		openIncidents: 0,
		scheduleGaps: 0,
		pendingShiftRequests: 0,
		pendingLeaveRequests: 0,
		payrollSnapshot: null as { totalPay: number; totalHours: number } | null,
		wasteSnapshot: { count: 0, cost: 0 },
		pendingItemRequests: 0,
		attendanceTrend: [] as { date: string; label: string; count: number }[]
	};

	if (!profile?.restaurant_id || !user) {
		return empty;
	}

	const startOfDay = new Date();
	startOfDay.setHours(0, 0, 0, 0);
	const todayIso = startOfDay.toISOString();
	const todayDate = todayIso.slice(0, 10);

	if (featureFlags.announcements) {
		const { data: announcements } = await supabase
			.from('announcements')
			.select('id, title, body, pinned, created_at')
			.order('pinned', { ascending: false })
			.order('created_at', { ascending: false })
			.limit(3);
		empty.announcements = announcements ?? [];
	}

	if (isManager) {
		// RLS scopes every query to the caller's restaurant/branch. Skip a query entirely when its feature is off.
		const [tasksRes, attendanceRes, tempRes, invRes, runsRes, summaryRes, incidentsRes] = await Promise.all([
			featureFlags.tasks
				? supabase.from('tasks').select('*').order('deadline', { ascending: true }).limit(20)
				: Promise.resolve({ data: null }),
			featureFlags.attendance
				? supabase.from('attendance').select('id, profile_id, profiles(full_name)').is('clock_out', null)
				: Promise.resolve({ data: null }),
			featureFlags.food_safety
				? supabase
						.from('temperature_logs')
						.select('*')
						.eq('is_critical', true)
						.gte('created_at', todayIso)
						.order('created_at', { ascending: false })
				: Promise.resolve({ data: null }),
			featureFlags.inventory ? supabase.from('inventory_items').select('*') : Promise.resolve({ data: null }),
			featureFlags.checklists
				? supabase.from('checklist_runs').select('status').eq('run_date', todayDate)
				: Promise.resolve({ data: null }),
			supabase.from('ai_summaries').select('*').order('generated_at', { ascending: false }).limit(1).maybeSingle(),
			featureFlags.incidents
				? supabase.from('incidents').select('id', { count: 'exact', head: true }).neq('status', 'resolved')
				: Promise.resolve({ count: 0 })
		]);

		const lowStock = (invRes.data ?? []).filter((item) => item.current_stock <= item.min_stock);
		const presentEmployees = (attendanceRes.data ?? []).map((a) => {
			const p = Array.isArray(a.profiles) ? a.profiles[0] : a.profiles;
			return { id: a.id, fullName: p?.full_name ?? 'Employee' };
		});
		const todayRuns = runsRes.data ?? [];

		Object.assign(empty, {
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
		});

		if (featureFlags.attendance) {
			const weekStart = new Date();
			weekStart.setDate(weekStart.getDate() - 6);
			weekStart.setHours(0, 0, 0, 0);
			const { data: attendanceWeek } = await supabase.from('attendance').select('clock_in, profile_id').gte('clock_in', weekStart.toISOString());

			const days: { date: string; label: string; count: number }[] = [];
			for (let i = 6; i >= 0; i--) {
				const d = new Date();
				d.setDate(d.getDate() - i);
				days.push({ date: d.toISOString().slice(0, 10), label: d.toLocaleDateString(undefined, { weekday: 'short' }), count: 0 });
			}
			const seenPerDay = new Map<string, Set<string>>();
			for (const row of attendanceWeek ?? []) {
				const key = new Date(row.clock_in).toISOString().slice(0, 10);
				if (!seenPerDay.has(key)) seenPerDay.set(key, new Set());
				seenPerDay.get(key)?.add(row.profile_id);
			}
			for (const d of days) d.count = seenPerDay.get(d.date)?.size ?? 0;
			empty.attendanceTrend = days;
		}

		if (featureFlags.schedule) {
			const { data: branches } = await supabase.from('branches').select('id').eq('restaurant_id', profile.restaurant_id);
			const branchIds = (branches ?? []).map((b) => b.id);

			if (branchIds.length > 0) {
				const [todayReqRes, allReqRes, leaveRes] = await Promise.all([
					supabase.from('shift_requirements').select('id, count_needed').eq('requirement_date', todayDate).in('branch_id', branchIds),
					supabase.from('shift_requirements').select('id').in('branch_id', branchIds),
					supabase.from('leave_requests').select('id', { count: 'exact', head: true }).eq('status', 'pending')
				]);

				const todayReqs = todayReqRes.data ?? [];
				const allReqIds = (allReqRes.data ?? []).map((r) => r.id);

				const filledMap = new Map<string, number>();
				if (todayReqs.length > 0) {
					const { data: shifts } = await supabase
						.from('shifts')
						.select('requirement_id')
						.in('requirement_id', todayReqs.map((r) => r.id));
					for (const s of shifts ?? []) {
						if (!s.requirement_id) continue;
						filledMap.set(s.requirement_id, (filledMap.get(s.requirement_id) ?? 0) + 1);
					}
				}
				empty.scheduleGaps = todayReqs.filter((r) => (filledMap.get(r.id) ?? 0) < r.count_needed).length;
				empty.pendingLeaveRequests = leaveRes.count ?? 0;

				if (allReqIds.length > 0) {
					const { count: pendingShiftCount } = await supabase
						.from('shift_requests')
						.select('id', { count: 'exact', head: true })
						.eq('status', 'pending')
						.in('requirement_id', allReqIds);
					empty.pendingShiftRequests = pendingShiftCount ?? 0;
				}
			}
		}

		if (featureFlags.payroll) {
			const period = resolvePeriod('this_month');
			const { rows } = await loadPayroll(supabase, { start: period.start, end: period.end });
			empty.payrollSnapshot = {
				totalPay: rows.reduce((sum, r) => sum + (r.pay ?? 0), 0),
				totalHours: Math.round((rows.reduce((sum, r) => sum + (r.minutes ?? 0), 0) / 60) * 10) / 10
			};
		}

		if (featureFlags.inventory) {
			const sevenDaysAgo = new Date();
			sevenDaysAgo.setDate(sevenDaysAgo.getDate() - 7);
			const [wasteRes, itemReqRes] = await Promise.all([
				supabase.from('waste_logs').select('cost').gte('created_at', sevenDaysAgo.toISOString()),
				supabase.from('inventory_requests').select('id', { count: 'exact', head: true }).eq('status', 'pending')
			]);
			empty.wasteSnapshot = {
				count: wasteRes.data?.length ?? 0,
				cost: (wasteRes.data ?? []).reduce((sum, w) => sum + (w.cost ?? 0), 0)
			};
			empty.pendingItemRequests = itemReqRes.count ?? 0;
		}

		return empty;
	}

	// Employee "My Day" view
	const [myTasksRes, myRunsRes, openAttendanceRes, myRolesRes, branchRes] = await Promise.all([
		featureFlags.tasks
			? supabase.from('tasks').select('*').eq('assigned_to', user.id).neq('status', 'completed').order('deadline', { ascending: true }).limit(10)
			: Promise.resolve({ data: null }),
		featureFlags.checklists
			? supabase
					.from('checklist_runs')
					.select('*, checklists(title)')
					.eq('assigned_to', user.id)
					.neq('status', 'completed')
					.order('due_at', { ascending: true })
					.limit(10)
			: Promise.resolve({ data: null }),
		featureFlags.attendance
			? supabase.from('attendance').select('*').eq('profile_id', user.id).is('clock_out', null).maybeSingle()
			: Promise.resolve({ data: null }),
		featureFlags.training
			? supabase.from('employee_job_roles').select('job_role_id').eq('profile_id', user.id)
			: Promise.resolve({ data: null }),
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
