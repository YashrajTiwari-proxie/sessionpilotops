import { error, fail } from '@sveltejs/kit';
import type { Actions, PageServerLoad } from './$types';
import { getSupabaseAdmin } from '$lib/server/supabaseAdmin';

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

async function loadBranchByToken(token: string) {
	if (!UUID_RE.test(token)) return null;
	const admin = getSupabaseAdmin();
	const { data } = await admin
		.from('branches')
		.select('id, name, restaurant_id, checkin_method, restaurants(name, is_locked, time_format)')
		.eq('kiosk_token', token)
		.maybeSingle();
	return data;
}

function restaurantOf(branch: { restaurants: unknown }) {
	return Array.isArray(branch.restaurants) ? branch.restaurants[0] : branch.restaurants;
}

export const load: PageServerLoad = async ({ params }) => {
	const branch = await loadBranchByToken(params.token);
	if (!branch) {
		error(404, 'This kiosk link is not valid. Ask a manager for the current link.');
	}

	const restaurant = restaurantOf(branch) as { name?: string; is_locked?: boolean; time_format?: '24h' | '12h' } | null;
	if (restaurant?.is_locked) {
		error(403, 'This restaurant is currently suspended. Ask a manager to contact SessionPilot.');
	}

	return {
		branchName: branch.name,
		restaurantName: restaurant?.name ?? '',
		timeFormat: restaurant?.time_format ?? '24h',
		checkinMethod: branch.checkin_method as 'pin' | 'qr',
		kioskToken: params.token
	};
};

export const actions: Actions = {
	punch: async ({ request, params }) => {
		const branch = await loadBranchByToken(params.token);
		if (!branch) return fail(404, { error: 'This kiosk link is no longer valid.' });

		const restaurant = restaurantOf(branch) as { is_locked?: boolean } | null;
		if (restaurant?.is_locked) {
			return fail(403, { error: 'This restaurant is currently suspended.' });
		}

		const formData = await request.formData();
		const pin = String(formData.get('pin') ?? '').trim();
		if (!/^\d{4,8}$/.test(pin)) {
			return fail(400, { error: 'Enter your personal code (4-8 digits).' });
		}

		const admin = getSupabaseAdmin();
		const { data: profile } = await admin
			.from('profiles')
			.select('id, full_name, employment_status')
			.eq('restaurant_id', branch.restaurant_id)
			.eq('pin_code', pin)
			.maybeSingle();

		if (!profile || profile.employment_status === 'terminated') {
			return fail(400, { error: 'Code not recognized. Check with your manager.' });
		}

		const now = new Date();

		const { data: open } = await admin
			.from('attendance')
			.select('id, clock_in')
			.eq('profile_id', profile.id)
			.is('clock_out', null)
			.maybeSingle();

		if (open) {
			const { error: updateError } = await admin
				.from('attendance')
				.update({ clock_out: now.toISOString() })
				.eq('id', open.id);
			if (updateError) return fail(400, { error: updateError.message });

			const minutes = Math.max(0, Math.round((now.getTime() - new Date(open.clock_in).getTime()) / 60000));
			return {
				punched: 'out' as const,
				name: profile.full_name,
				time: now.toISOString(),
				workedMinutes: minutes
			};
		}

		// Late if there is a shift that started more than 10 minutes ago.
		const { data: activeShift } = await admin
			.from('shifts')
			.select('start_time')
			.eq('profile_id', profile.id)
			.lte('start_time', new Date(now.getTime() + 60 * 60 * 1000).toISOString())
			.gte('end_time', now.toISOString())
			.maybeSingle();

		let status = 'normal';
		if (activeShift && now.getTime() - new Date(activeShift.start_time).getTime() > 10 * 60 * 1000) {
			status = 'late';
		}

		const { error: insertError } = await admin.from('attendance').insert({
			profile_id: profile.id,
			branch_id: branch.id,
			clock_in: now.toISOString(),
			method: 'pin',
			status
		});
		if (insertError) return fail(400, { error: insertError.message });

		return {
			punched: 'in' as const,
			name: profile.full_name,
			time: now.toISOString(),
			late: status === 'late'
		};
	}
};
