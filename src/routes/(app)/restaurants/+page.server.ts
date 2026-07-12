import { fail, redirect } from '@sveltejs/kit';
import type { Actions, PageServerLoad } from './$types';
import { loadOwnProfile } from '$lib/server/profile';
import { getEffectiveLimits, countBranches, limitReachedMessage } from '$lib/server/planLimits';

const WEEKDAY_NAMES = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

export const load: PageServerLoad = async ({ locals: { supabase }, parent }) => {
	const { profile } = await parent();
	if (profile && !['owner', 'ops_manager'].includes(profile.role)) {
		redirect(303, '/dashboard');
	}
	if (!profile?.restaurant_id) {
		return {
			restaurant: null,
			branches: [],
			orgChart: { owners: [], opsManagers: [], branches: [], unassigned: [] },
			hoursByBranch: {} as Record<
				string,
				{ day_of_week: number; dayName: string; is_closed: boolean; open_time: string; close_time: string }[]
			>,
			holidays: [],
			weekdayNames: WEEKDAY_NAMES
		};
	}

	const [restaurantRes, branchesRes, peopleRes, hoursRes, holidaysRes] = await Promise.all([
		supabase.from('restaurants').select('*').eq('id', profile.restaurant_id).single(),
		supabase.from('branches').select('*, branch_areas(*)').eq('restaurant_id', profile.restaurant_id).order('created_at'),
		supabase
			.from('profiles')
			.select('id, full_name, role, branch_id, avatar_url, employment_status')
			.eq('restaurant_id', profile.restaurant_id)
			.order('full_name'),
		supabase.from('branch_hours').select('*'),
		supabase.from('holidays').select('*').eq('restaurant_id', profile.restaurant_id).order('date')
	]);

	const branches = branchesRes.data ?? [];
	const people = (peopleRes.data ?? []).filter((p) => p.employment_status !== 'terminated');

	const owners = people.filter((p) => p.role === 'owner');
	const opsManagers = people.filter((p) => p.role === 'ops_manager');
	const orgBranches = branches.map((b) => ({
		id: b.id,
		name: b.name,
		managers: people.filter((p) => p.role === 'manager' && p.branch_id === b.id),
		supervisors: people.filter((p) => p.role === 'supervisor' && p.branch_id === b.id),
		employees: people.filter((p) => p.role === 'employee' && p.branch_id === b.id)
	}));
	const unassigned = people.filter((p) => !p.branch_id && !['owner', 'ops_manager'].includes(p.role));

	const hoursByBranch = new Map<
		string,
		{ day_of_week: number; dayName: string; is_closed: boolean; open_time: string; close_time: string }[]
	>();
	for (const branch of branches) {
		const rows = (hoursRes.data ?? []).filter((h) => h.branch_id === branch.id);
		const byDay = new Map(rows.map((r) => [r.day_of_week, r]));
		const full = Array.from({ length: 7 }, (_, day) => {
			const existing = byDay.get(day);
			return {
				day_of_week: day,
				dayName: WEEKDAY_NAMES[day],
				is_closed: existing?.is_closed ?? false,
				open_time: existing?.open_time ?? '09:00',
				close_time: existing?.close_time ?? '22:00'
			};
		});
		hoursByBranch.set(branch.id, full);
	}

	return {
		restaurant: restaurantRes.data,
		branches,
		orgChart: { owners, opsManagers, branches: orgBranches, unassigned },
		hoursByBranch: Object.fromEntries(hoursByBranch),
		holidays: holidaysRes.data ?? [],
		weekdayNames: WEEKDAY_NAMES
	};
};

export const actions: Actions = {
	renameRestaurant: async ({ request, locals: { supabase } }) => {
		const formData = await request.formData();
		const id = String(formData.get('id') ?? '');
		const name = String(formData.get('name') ?? '').trim();
		if (!name) return fail(400, { error: 'Name is required.' });

		const { error: updateError } = await supabase.from('restaurants').update({ name }).eq('id', id);
		if (updateError) return fail(400, { error: updateError.message });
		return { success: true };
	},

	createBranch: async ({ request, locals: { supabase, user } }) => {
		const profile = await loadOwnProfile(supabase, user);
		const formData = await request.formData();
		const name = String(formData.get('name') ?? '').trim();
		const address = String(formData.get('address') ?? '').trim();

		if (!name) return fail(400, { error: 'Branch name is required.' });
		if (!profile?.restaurant_id) return fail(400, { error: 'No restaurant found.' });

		const limits = await getEffectiveLimits(supabase, profile.restaurant_id);
		if (limits.branchLimit !== null) {
			const currentCount = await countBranches(supabase, profile.restaurant_id);
			if (currentCount >= limits.branchLimit) {
				return fail(403, { error: limitReachedMessage(limits.tierName, limits.branchLimit, 'branches'), limitReached: true });
			}
		}

		const { error: insertError } = await supabase.from('branches').insert({
			restaurant_id: profile.restaurant_id,
			name,
			address: address || null
		});
		if (insertError) return fail(400, { error: insertError.message });
		return { success: true };
	},

	updateLocation: async ({ request, locals: { supabase } }) => {
		const formData = await request.formData();
		const id = String(formData.get('id') ?? '');
		const lat = Number(formData.get('lat') ?? '');
		const lng = Number(formData.get('lng') ?? '');
		if (!id || Number.isNaN(lat) || Number.isNaN(lng) || lat < -90 || lat > 90 || lng < -180 || lng > 180) {
			return fail(400, { error: 'Enter a valid latitude (-90 to 90) and longitude (-180 to 180).' });
		}

		const { error: updateError } = await supabase.from('branches').update({ gps_lat: lat, gps_lng: lng }).eq('id', id);
		if (updateError) return fail(400, { error: updateError.message });
		return { success: true };
	},

	deleteBranch: async ({ request, locals: { supabase } }) => {
		const formData = await request.formData();
		const id = String(formData.get('id') ?? '');
		const { error: deleteError } = await supabase.from('branches').delete().eq('id', id);
		if (deleteError) return fail(400, { error: deleteError.message });
		return { success: true };
	},

	updateCheckinMethod: async ({ request, locals: { supabase } }) => {
		const formData = await request.formData();
		const id = String(formData.get('id') ?? '');
		const checkinMethod = String(formData.get('checkinMethod') ?? 'pin');
		if (!['pin', 'qr'].includes(checkinMethod)) return fail(400, { error: 'Invalid check-in method.' });

		const { error: updateError } = await supabase.from('branches').update({ checkin_method: checkinMethod }).eq('id', id);
		if (updateError) return fail(400, { error: updateError.message });
		return { success: true };
	},

	regenerateKioskToken: async ({ request, locals: { supabase } }) => {
		const formData = await request.formData();
		const id = String(formData.get('id') ?? '');

		const { error: updateError } = await supabase
			.from('branches')
			.update({ kiosk_token: crypto.randomUUID() })
			.eq('id', id);
		if (updateError) return fail(400, { error: updateError.message });
		return { success: true };
	},

	addArea: async ({ request, locals: { supabase } }) => {
		const formData = await request.formData();
		const branchId = String(formData.get('branchId') ?? '');
		const name = String(formData.get('name') ?? '').trim();
		const type = String(formData.get('type') ?? 'kitchen');

		if (!name || !branchId) return fail(400, { error: 'Area name is required.' });

		const { error: insertError } = await supabase.from('branch_areas').insert({ branch_id: branchId, name, type });
		if (insertError) return fail(400, { error: insertError.message });
		return { success: true };
	},

	saveHours: async ({ request, locals: { supabase } }) => {
		const formData = await request.formData();
		const branchId = String(formData.get('branchId') ?? '');
		if (!branchId) return fail(400, { error: 'No branch specified.' });

		const rows = Array.from({ length: 7 }, (_, day) => ({
			branch_id: branchId,
			day_of_week: day,
			is_closed: formData.get(`closed_${day}`) === 'on',
			open_time: String(formData.get(`open_${day}`) ?? '09:00'),
			close_time: String(formData.get(`close_${day}`) ?? '22:00')
		}));

		const { error: upsertError } = await supabase.from('branch_hours').upsert(rows, { onConflict: 'branch_id,day_of_week' });
		if (upsertError) return fail(400, { error: upsertError.message });
		return { success: true, hoursSavedFor: branchId };
	},

	addHoliday: async ({ request, locals: { supabase, user } }) => {
		const profile = await loadOwnProfile(supabase, user);
		if (!profile?.restaurant_id) return fail(400, { error: 'No restaurant found.' });

		const formData = await request.formData();
		const date = String(formData.get('date') ?? '');
		const name = String(formData.get('name') ?? '').trim();
		const branchId = String(formData.get('branchId') ?? '');
		const type = String(formData.get('type') ?? 'closed');
		const customOpen = String(formData.get('customOpenTime') ?? '');
		const customClose = String(formData.get('customCloseTime') ?? '');

		if (!date || !name) return fail(400, { error: 'Date and name are required.' });

		const { error: insertError } = await supabase.from('holidays').insert({
			restaurant_id: profile.restaurant_id,
			branch_id: branchId || null,
			date,
			name,
			type,
			custom_open_time: type === 'custom_hours' ? customOpen || null : null,
			custom_close_time: type === 'custom_hours' ? customClose || null : null,
			created_by: profile.id
		});
		if (insertError) return fail(400, { error: insertError.message });
		return { success: true };
	},

	deleteHoliday: async ({ request, locals: { supabase } }) => {
		const formData = await request.formData();
		const id = String(formData.get('id') ?? '');
		const { error: deleteError } = await supabase.from('holidays').delete().eq('id', id);
		if (deleteError) return fail(400, { error: deleteError.message });
		return { success: true };
	}
};
