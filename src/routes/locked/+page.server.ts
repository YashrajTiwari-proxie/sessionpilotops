import { redirect } from '@sveltejs/kit';
import type { PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ locals: { supabase }, parent }) => {
	const { profile } = await parent();
	if (!profile?.restaurant_id) {
		redirect(303, '/dashboard');
	}

	const { data: restaurant } = await supabase
		.from('restaurants')
		.select('name, is_locked, locked_reason')
		.eq('id', profile.restaurant_id)
		.single();

	if (!restaurant?.is_locked) {
		redirect(303, '/dashboard');
	}

	return { restaurantName: restaurant.name, lockedReason: restaurant.locked_reason };
};
