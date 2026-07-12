import { redirect } from '@sveltejs/kit';
import type { PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ locals: { supabase }, parent }) => {
	const { profile } = await parent();
	if (!profile || !['owner', 'ops_manager'].includes(profile.role)) {
		redirect(303, '/dashboard');
	}
	if (!profile.restaurant_id) {
		return { restaurant: null, invoices: [], planHistory: [], totalReceived: 0, activeContract: null };
	}

	const [restaurantRes, invoicesRes, historyRes, contractRes] = await Promise.all([
		supabase.from('restaurants').select('*').eq('id', profile.restaurant_id).single(),
		supabase.from('invoices').select('*').eq('restaurant_id', profile.restaurant_id).order('period_start', { ascending: false }),
		supabase
			.from('restaurant_plan_history')
			.select('*')
			.eq('restaurant_id', profile.restaurant_id)
			.order('changed_at', { ascending: false }),
		supabase.from('contracts').select('*').eq('restaurant_id', profile.restaurant_id).eq('status', 'active').maybeSingle()
	]);

	const invoices = invoicesRes.data ?? [];
	const totalReceived = invoices.filter((i) => i.status === 'paid').reduce((sum, i) => sum + Number(i.amount), 0);

	return {
		restaurant: restaurantRes.data,
		invoices,
		planHistory: historyRes.data ?? [],
		totalReceived,
		activeContract: contractRes.data ?? null
	};
};
