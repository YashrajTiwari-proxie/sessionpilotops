import { fail } from '@sveltejs/kit';
import type { Actions, PageServerLoad } from './$types';
import { loadOwnProfile } from '$lib/server/profile';

export const load: PageServerLoad = async ({ locals: { supabase }, parent }) => {
	const { profile } = await parent();

	const [itemsRes, branchesRes, wasteRes] = await Promise.all([
		supabase.from('inventory_items').select('*').order('name'),
		supabase.from('branches').select('id, name').eq('restaurant_id', profile?.restaurant_id ?? ''),
		supabase.from('waste_logs').select('*, inventory_items(name), profiles(full_name)').order('created_at', { ascending: false }).limit(30)
	]);

	const canManage = profile && ['owner', 'ops_manager', 'manager', 'supervisor'].includes(profile.role);

	return { items: itemsRes.data ?? [], branches: branchesRes.data ?? [], wasteLogs: wasteRes.data ?? [], canManage };
};

export const actions: Actions = {
	createItem: async ({ request, locals: { supabase } }) => {
		const formData = await request.formData();
		const branchId = String(formData.get('branchId') ?? '');
		const name = String(formData.get('name') ?? '').trim();
		const category = String(formData.get('category') ?? 'ingredient');
		const unit = String(formData.get('unit') ?? 'unit').trim();
		const currentStock = Number(formData.get('currentStock') ?? 0);
		const minStock = Number(formData.get('minStock') ?? 0);
		const supplier = String(formData.get('supplier') ?? '').trim();
		const expiryDate = String(formData.get('expiryDate') ?? '');

		if (!branchId || !name) return fail(400, { error: 'Branch and name are required.' });

		const { error: insertError } = await supabase.from('inventory_items').insert({
			branch_id: branchId,
			name,
			category,
			unit: unit || 'unit',
			current_stock: currentStock,
			min_stock: minStock,
			supplier: supplier || null,
			expiry_date: expiryDate || null
		});

		if (insertError) return fail(400, { error: insertError.message });
		return { success: true };
	},

	adjustStock: async ({ request, locals: { supabase, user } }) => {
		const formData = await request.formData();
		const itemId = String(formData.get('itemId') ?? '');
		const type = String(formData.get('type') ?? 'adjust');
		const quantity = Number(formData.get('quantity') ?? 0);

		if (!itemId || Number.isNaN(quantity) || quantity === 0) {
			return fail(400, { error: 'Quantity is required.' });
		}
		if (!user) return fail(401, { error: 'Not authenticated.' });

		const { data: item } = await supabase.from('inventory_items').select('current_stock').eq('id', itemId).single();
		if (!item) return fail(404, { error: 'Item not found.' });

		const delta = type === 'purchase' ? quantity : -Math.abs(quantity);
		const newStock = Math.max(0, item.current_stock + delta);

		const { error: txError } = await supabase.from('inventory_transactions').insert({
			item_id: itemId,
			type,
			quantity,
			created_by: user.id
		});
		if (txError) return fail(400, { error: txError.message });

		const { error: updateError } = await supabase.from('inventory_items').update({ current_stock: newStock }).eq('id', itemId);
		if (updateError) return fail(400, { error: updateError.message });

		return { success: true };
	},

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
