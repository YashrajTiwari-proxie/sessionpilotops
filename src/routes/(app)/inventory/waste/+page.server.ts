import { fail } from '@sveltejs/kit';
import type { Actions, PageServerLoad } from './$types';
import { loadOwnProfile } from '$lib/server/profile';

const STOCK_ROLES = ['owner', 'ops_manager', 'manager', 'supervisor'];

export const load: PageServerLoad = async ({ locals: { supabase }, parent }) => {
	const { profile } = await parent();
	const canManage = Boolean(profile && STOCK_ROLES.includes(profile.role));

	const [wasteRes, itemsRes, branchesRes, pendingRequestsRes] = await Promise.all([
		supabase.from('waste_logs').select('*, inventory_items(name), profiles(full_name)').order('created_at', { ascending: false }).limit(50),
		supabase.from('inventory_items').select('id, name').order('name'),
		supabase.from('branches').select('id, name').eq('restaurant_id', profile?.restaurant_id ?? ''),
		supabase.from('inventory_requests').select('id', { count: 'exact', head: true }).eq('status', 'pending')
	]);

	return {
		wasteLogs: wasteRes.data ?? [],
		items: itemsRes.data ?? [],
		branches: branchesRes.data ?? [],
		canManage,
		pendingRequests: pendingRequestsRes.count ?? 0
	};
};

export const actions: Actions = {
	logWaste: async ({ request, locals: { supabase, user } }) => {
		const profile = await loadOwnProfile(supabase, user);
		const formData = await request.formData();
		const branchId = String(formData.get('branchId') ?? '');
		const itemId = String(formData.get('itemId') ?? '');
		const reason = String(formData.get('reason') ?? '').trim();
		const weightKg = Number(formData.get('weightKg') ?? 0);
		const cost = formData.get('cost') ? Number(formData.get('cost')) : null;
		const photo = formData.get('photo') as File | null;

		if (!branchId || !reason) return fail(400, { error: 'Branch and reason are required.' });
		if (!user || !profile?.restaurant_id) return fail(401, { error: 'Not authenticated.' });

		let photoPath: string | null = null;
		if (photo && photo.size > 0) {
			const path = `${profile.restaurant_id}/${branchId}/${Date.now()}-${photo.name}`;
			const { error: uploadError } = await supabase.storage.from('waste-photos').upload(path, photo);
			if (!uploadError) photoPath = path;
		}

		const { error: insertError } = await supabase.from('waste_logs').insert({
			branch_id: branchId,
			item_id: itemId || null,
			reason,
			weight_kg: weightKg || 0,
			cost,
			employee_id: user.id,
			photo_path: photoPath
		});

		if (insertError) return fail(400, { error: insertError.message });
		return { success: true };
	}
};
