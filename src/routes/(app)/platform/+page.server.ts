import { redirect } from '@sveltejs/kit';
import type { PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ locals: { supabase }, parent }) => {
	const { profile } = await parent();
	if (!profile?.is_platform_admin) {
		redirect(303, '/dashboard');
	}

	const [restaurantsRes, branchesRes, profilesRes, tasksRes] = await Promise.all([
		supabase.from('restaurants').select('*').order('created_at'),
		supabase.from('branches').select('id, restaurant_id, name'),
		supabase.from('profiles').select('id, restaurant_id, full_name, role, employment_status'),
		supabase.from('tasks').select('id, restaurant_id, status')
	]);

	const branches = branchesRes.data ?? [];
	const people = profilesRes.data ?? [];
	const tasks = tasksRes.data ?? [];

	const restaurants = (restaurantsRes.data ?? []).map((r) => {
		const restaurantBranches = branches.filter((b) => b.restaurant_id === r.id);
		const restaurantPeople = people.filter((p) => p.restaurant_id === r.id);
		const restaurantTasks = tasks.filter((t) => t.restaurant_id === r.id);
		const owner = restaurantPeople.find((p) => p.id === r.owner_id);

		return {
			id: r.id,
			name: r.name,
			createdAt: r.created_at,
			ownerName: owner?.full_name ?? 'Unknown',
			branches: restaurantBranches,
			employeeCount: restaurantPeople.length,
			activeCount: restaurantPeople.filter((p) => p.employment_status === 'active').length,
			openTasks: restaurantTasks.filter((t) => t.status !== 'completed').length,
			overdueTasks: restaurantTasks.filter((t) => t.status === 'overdue').length
		};
	});

	return {
		restaurants,
		totals: {
			restaurants: restaurants.length,
			branches: branches.length,
			employees: people.length
		}
	};
};
