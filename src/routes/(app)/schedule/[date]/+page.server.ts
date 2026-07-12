import { error, fail } from '@sveltejs/kit';
import type { Actions, PageServerLoad } from './$types';
import { autoAssignDay } from '$lib/server/shiftPlan';

interface HourBlock {
	hour: number;
	label: string;
	covered: boolean;
	staffCount: number;
}

function buildHourCoverage(
	date: string,
	shifts: { start_time: string; end_time: string }[],
	requirements: { start_time: string; end_time: string }[]
): HourBlock[] {
	const starts: number[] = [];
	const ends: number[] = [];
	for (const r of requirements) {
		starts.push(Number(r.start_time.slice(0, 2)));
		ends.push(Number(r.end_time.slice(0, 2)) || 24);
	}
	for (const s of shifts) {
		starts.push(new Date(s.start_time).getHours());
		ends.push(new Date(s.end_time).getHours() || 24);
	}

	let minHour = starts.length ? Math.max(0, Math.min(...starts) - 1) : 8;
	let maxHour = ends.length ? Math.min(24, Math.max(...ends) + 1) : 22;
	if (maxHour <= minHour) {
		minHour = 8;
		maxHour = 22;
	}

	const blocks: HourBlock[] = [];
	for (let h = minHour; h < maxHour; h++) {
		const hourStart = new Date(`${date}T${String(h).padStart(2, '0')}:00:00`);
		const hourEnd = new Date(hourStart.getTime() + 3600000);
		const staffCount = shifts.filter((s) => new Date(s.start_time) < hourEnd && new Date(s.end_time) > hourStart).length;
		blocks.push({ hour: h, label: `${h}:00`, covered: staffCount > 0, staffCount });
	}
	return blocks;
}

export const load: PageServerLoad = async ({ params, url, locals: { supabase }, parent }) => {
	const { profile } = await parent();
	const branchId = url.searchParams.get('branch') || profile?.branch_id || '';

	if (!branchId) {
		error(400, 'No branch selected.');
	}

	const [branchRes, jobRolesRes, requirementsRes, shiftsRes, employeesRes, holidaysRes, hoursRes, requestsRes] = await Promise.all([
		supabase.from('branches').select('id, name').eq('id', branchId).single(),
		supabase.from('job_roles').select('id, name').eq('restaurant_id', profile?.restaurant_id ?? ''),
		supabase
			.from('shift_requirements')
			.select('*, job_roles(name)')
			.eq('branch_id', branchId)
			.eq('requirement_date', params.date)
			.order('start_time'),
		supabase
			.from('shifts')
			.select('*, profiles(full_name), job_roles(name)')
			.eq('branch_id', branchId)
			.gte('start_time', `${params.date}T00:00:00`)
			.lte('start_time', `${params.date}T23:59:59`),
		supabase.from('profiles').select('id, full_name').eq('branch_id', branchId),
		supabase
			.from('holidays')
			.select('id, name, type, branch_id, custom_open_time, custom_close_time')
			.eq('restaurant_id', profile?.restaurant_id ?? '')
			.eq('date', params.date),
		supabase.from('branch_hours').select('is_closed, open_time, close_time').eq('branch_id', branchId).eq('day_of_week', new Date(`${params.date}T00:00:00`).getDay()).maybeSingle(),
		supabase.from('shift_requests').select('*, profiles!shift_requests_profile_id_fkey(full_name)').eq('status', 'pending')
	]);

	const holidayToday = (holidaysRes.data ?? []).find((h) => !h.branch_id || h.branch_id === branchId) ?? null;
	const hoursToday = hoursRes.data ?? null;

	const shifts = shiftsRes.data ?? [];
	const requirementIds = new Set((requirementsRes.data ?? []).map((r) => r.id));
	const pendingRequests = (requestsRes.data ?? []).filter((r) => requirementIds.has(r.requirement_id));

	const requirements = (requirementsRes.data ?? []).map((req) => {
		const assignedShifts = shifts.filter((s) => s.requirement_id === req.id);
		const requests = pendingRequests.filter((r) => r.requirement_id === req.id);
		return { ...req, filled: assignedShifts.length, assignedShifts, requests };
	});

	const unassignedShifts = shifts.filter((s) => !s.requirement_id);

	const canManage = profile && ['owner', 'ops_manager', 'manager', 'supervisor'].includes(profile.role);

	const totalNeeded = requirements.reduce((sum, r) => sum + r.count_needed, 0);
	const totalFilled = requirements.reduce((sum, r) => sum + Math.min(r.filled, r.count_needed), 0);
	const hourCoverage = buildHourCoverage(params.date, shifts, requirementsRes.data ?? []);
	const gapHours = hourCoverage.filter((h) => !h.covered).length;

	return {
		date: params.date,
		branch: branchRes.data,
		branchId,
		jobRoles: jobRolesRes.data ?? [],
		requirements,
		unassignedShifts,
		employees: employeesRes.data ?? [],
		canManage,
		totalNeeded,
		totalFilled,
		hourCoverage,
		gapHours,
		holidayToday,
		hoursToday
	};
};

export const actions: Actions = {
	addRequirement: async ({ request, params, locals: { supabase } }) => {
		const formData = await request.formData();
		const branchId = String(formData.get('branchId') ?? '');
		const jobRoleId = String(formData.get('jobRoleId') ?? '');
		const countNeeded = Number(formData.get('countNeeded') ?? 1);
		const startTime = String(formData.get('startTime') ?? '');
		const endTime = String(formData.get('endTime') ?? '');
		const station = String(formData.get('station') ?? '').trim();

		if (!branchId || !jobRoleId || !startTime || !endTime) {
			return fail(400, { error: 'Job role, start, and end time are required.' });
		}

		const { error: insertError } = await supabase.from('shift_requirements').insert({
			branch_id: branchId,
			requirement_date: params.date,
			job_role_id: jobRoleId,
			count_needed: countNeeded || 1,
			start_time: startTime,
			end_time: endTime,
			station: station || null
		});

		if (insertError) return fail(400, { error: insertError.message });
		return { success: true };
	},

	deleteRequirement: async ({ request, locals: { supabase } }) => {
		const formData = await request.formData();
		const id = String(formData.get('id') ?? '');
		const { error: deleteError } = await supabase.from('shift_requirements').delete().eq('id', id);
		if (deleteError) return fail(400, { error: deleteError.message });
		return { success: true };
	},

	// Dragging a block's edge on the grid extends/shortens it. Only meaningful
	// before anyone's assigned to it - once a shift exists against this
	// requirement, its time is fixed and this action is never called for it
	// (the UI hides the resize handles), but re-check server-side too.
	resizeRequirement: async ({ request, locals: { supabase } }) => {
		const formData = await request.formData();
		const id = String(formData.get('id') ?? '');
		const startTime = String(formData.get('startTime') ?? '');
		const endTime = String(formData.get('endTime') ?? '');
		if (!id || !startTime || !endTime || startTime >= endTime) return fail(400, { error: 'Invalid time range.' });

		const { count: filledCount } = await supabase.from('shifts').select('id', { count: 'exact', head: true }).eq('requirement_id', id);
		if (filledCount) return fail(400, { error: 'This slot already has someone assigned - remove them first to resize it.' });

		const { error: updateError } = await supabase.from('shift_requirements').update({ start_time: startTime, end_time: endTime }).eq('id', id);
		if (updateError) return fail(400, { error: updateError.message });
		return { success: true };
	},

	manualAssign: async ({ request, params, locals: { supabase } }) => {
		const formData = await request.formData();
		const requirementId = String(formData.get('requirementId') ?? '');
		const profileId = String(formData.get('profileId') ?? '');

		if (!requirementId || !profileId) {
			return fail(400, { error: 'Choose an employee to assign.' });
		}

		const { data: requirement } = await supabase
			.from('shift_requirements')
			.select('*, job_roles(name)')
			.eq('id', requirementId)
			.single();

		if (!requirement) return fail(404, { error: 'Requirement not found.' });

		const { error: insertError } = await supabase.from('shifts').insert({
			branch_id: requirement.branch_id,
			profile_id: profileId,
			job_role_id: requirement.job_role_id,
			requirement_id: requirement.id,
			position: requirement.job_roles?.name ?? 'Open slot',
			station: requirement.station,
			start_time: `${params.date}T${requirement.start_time}`,
			end_time: `${params.date}T${requirement.end_time}`,
			status: 'scheduled'
		});

		if (insertError) return fail(400, { error: insertError.message });
		return { success: true };
	},

	approveRequest: async ({ request, params, locals: { supabase, user } }) => {
		const formData = await request.formData();
		const requestId = String(formData.get('requestId') ?? '');

		const { data: shiftRequest } = await supabase.from('shift_requests').select('*').eq('id', requestId).single();
		if (!shiftRequest) return fail(404, { error: 'Request not found.' });

		const { data: requirement } = await supabase.from('shift_requirements').select('*, job_roles(name)').eq('id', shiftRequest.requirement_id).single();
		if (!requirement) return fail(404, { error: 'Shift requirement not found.' });

		const { error: insertError } = await supabase.from('shifts').insert({
			branch_id: requirement.branch_id,
			profile_id: shiftRequest.profile_id,
			job_role_id: requirement.job_role_id,
			requirement_id: requirement.id,
			position: requirement.job_roles?.name ?? 'Open slot',
			station: requirement.station,
			start_time: `${params.date}T${requirement.start_time}`,
			end_time: `${params.date}T${requirement.end_time}`,
			status: 'scheduled'
		});
		if (insertError) return fail(400, { error: insertError.message });

		const { error: updateError } = await supabase
			.from('shift_requests')
			.update({ status: 'approved', responded_by: user?.id ?? null, responded_at: new Date().toISOString() })
			.eq('id', requestId);
		if (updateError) return fail(400, { error: updateError.message });

		return { success: true };
	},

	rejectRequest: async ({ request, locals: { supabase, user } }) => {
		const formData = await request.formData();
		const requestId = String(formData.get('requestId') ?? '');

		const { error: updateError } = await supabase
			.from('shift_requests')
			.update({ status: 'rejected', responded_by: user?.id ?? null, responded_at: new Date().toISOString() })
			.eq('id', requestId);
		if (updateError) return fail(400, { error: updateError.message });
		return { success: true };
	},

	removeShift: async ({ request, locals: { supabase } }) => {
		const formData = await request.formData();
		const id = String(formData.get('id') ?? '');
		const { error: deleteError } = await supabase.from('shifts').delete().eq('id', id);
		if (deleteError) return fail(400, { error: deleteError.message });
		return { success: true };
	},

	autoAssign: async ({ request, params, locals: { supabase } }) => {
		const formData = await request.formData();
		const branchId = String(formData.get('branchId') ?? '');
		if (!branchId) return fail(400, { error: 'No branch selected.' });

		const result = await autoAssignDay(supabase, branchId, params.date);
		return { success: true, autoAssignResult: result };
	},

	copySchedule: async ({ request, params, locals: { supabase } }) => {
		const formData = await request.formData();
		const branchId = String(formData.get('branchId') ?? '');
		const targetDate = String(formData.get('targetDate') ?? '');
		const repeatCount = Math.min(52, Math.max(1, Number(formData.get('repeatCount') ?? 1)));
		const intervalDays = Math.max(1, Number(formData.get('intervalDays') ?? 7));

		if (!branchId || !targetDate) {
			return fail(400, { error: 'Choose a target date to copy to.' });
		}

		const [reqRes, shiftsRes] = await Promise.all([
			supabase.from('shift_requirements').select('*').eq('branch_id', branchId).eq('requirement_date', params.date),
			supabase
				.from('shifts')
				.select('*')
				.eq('branch_id', branchId)
				.gte('start_time', `${params.date}T00:00:00`)
				.lte('start_time', `${params.date}T23:59:59`)
		]);

		const sourceRequirements = reqRes.data ?? [];
		const sourceShifts = shiftsRes.data ?? [];

		if (sourceRequirements.length === 0 && sourceShifts.length === 0) {
			return fail(400, { error: "This day has no requirements or shifts yet - nothing to copy." });
		}

		const baseDate = new Date(`${targetDate}T00:00:00`);
		let copiedRequirements = 0;
		let copiedShifts = 0;
		let skippedDates = 0;

		for (let occurrence = 0; occurrence < repeatCount; occurrence++) {
			const destDate = new Date(baseDate.getTime() + occurrence * intervalDays * 24 * 60 * 60 * 1000);
			const destDateStr = destDate.toISOString().slice(0, 10);

			const { data: existingOnDest } = await supabase
				.from('shift_requirements')
				.select('job_role_id, start_time, end_time')
				.eq('branch_id', branchId)
				.eq('requirement_date', destDateStr);
			const existingKeys = new Set((existingOnDest ?? []).map((r) => `${r.job_role_id}|${r.start_time}|${r.end_time}`));

			const requirementIdMap = new Map<string, string>();

			for (const req of sourceRequirements) {
				const key = `${req.job_role_id}|${req.start_time}|${req.end_time}`;
				if (existingKeys.has(key)) {
					skippedDates++;
					continue;
				}
				const { data: newReq, error: reqError } = await supabase
					.from('shift_requirements')
					.insert({
						branch_id: branchId,
						requirement_date: destDateStr,
						job_role_id: req.job_role_id,
						count_needed: req.count_needed,
						start_time: req.start_time,
						end_time: req.end_time,
						station: req.station
					})
					.select()
					.single();
				if (reqError || !newReq) continue;
				requirementIdMap.set(req.id, newReq.id);
				copiedRequirements++;
			}

			for (const shift of sourceShifts) {
				const shiftStart = new Date(shift.start_time);
				const shiftEnd = new Date(shift.end_time);
				const durationMs = shiftEnd.getTime() - shiftStart.getTime();
				const newStart = new Date(destDate);
				newStart.setHours(shiftStart.getHours(), shiftStart.getMinutes(), 0, 0);
				const newEnd = new Date(newStart.getTime() + durationMs);

				const { error: shiftError } = await supabase.from('shifts').insert({
					branch_id: shift.branch_id,
					profile_id: shift.profile_id,
					position: shift.position,
					station: shift.station,
					start_time: newStart.toISOString(),
					end_time: newEnd.toISOString(),
					status: 'scheduled',
					job_role_id: shift.job_role_id,
					requirement_id: shift.requirement_id ? requirementIdMap.get(shift.requirement_id) ?? null : null
				});
				if (!shiftError) copiedShifts++;
			}
		}

		return {
			success: true,
			copyResult: { requirements: copiedRequirements, shifts: copiedShifts, occurrences: repeatCount, skipped: skippedDates }
		};
	}
};
