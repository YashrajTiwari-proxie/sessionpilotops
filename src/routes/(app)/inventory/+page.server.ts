import { fail } from '@sveltejs/kit';
import type { Actions, PageServerLoad } from './$types';
import { loadOwnProfile } from '$lib/server/profile';

const STOCK_ROLES = ['owner', 'ops_manager', 'manager', 'supervisor'];
const MANAGER_ROLES = ['owner', 'ops_manager', 'manager'];

export const load: PageServerLoad = async ({ locals: { supabase }, parent }) => {
	const { profile } = await parent();
	const canManage = Boolean(profile && STOCK_ROLES.includes(profile.role));
	const canManageItems = Boolean(profile && MANAGER_ROLES.includes(profile.role));

	const [itemsRes, branchesRes, pendingRequestsRes] = await Promise.all([
		supabase.from('inventory_items').select('*').order('name'),
		supabase.from('branches').select('id, name').eq('restaurant_id', profile?.restaurant_id ?? ''),
		supabase.from('inventory_requests').select('id', { count: 'exact', head: true }).eq('status', 'pending')
	]);

	const items = itemsRes.data ?? [];

	return {
		items,
		branches: branchesRes.data ?? [],
		canManage,
		canManageItems,
		pendingRequests: pendingRequestsRes.count ?? 0,
		lowStockCount: items.filter((i) => i.current_stock > 0 && i.current_stock <= i.min_stock).length,
		outOfStockCount: items.filter((i) => i.current_stock === 0).length
	};
};

export const actions: Actions = {
	createItem: async ({ request, locals: { supabase, user } }) => {
		const profile = await loadOwnProfile(supabase, user);
		if (!profile || !MANAGER_ROLES.includes(profile.role)) {
			return fail(403, { error: 'Only owners and managers can add inventory items.' });
		}

		const formData = await request.formData();
		const branchId = String(formData.get('branchId') ?? '');
		const name = String(formData.get('name') ?? '').trim();
		const category = String(formData.get('category') ?? 'ingredient');
		const unit = String(formData.get('unit') ?? 'unit').trim();
		const currentStock = Math.round(Number(formData.get('currentStock') ?? 0));
		const minStock = Math.round(Number(formData.get('minStock') ?? 0));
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

	updateThreshold: async ({ request, locals: { supabase, user } }) => {
		const profile = await loadOwnProfile(supabase, user);
		if (!profile || !MANAGER_ROLES.includes(profile.role)) {
			return fail(403, { error: 'Only owners and managers can change stock thresholds.' });
		}

		const formData = await request.formData();
		const itemId = String(formData.get('itemId') ?? '');
		const minStock = Math.round(Number(formData.get('minStock') ?? 0));
		if (!itemId || Number.isNaN(minStock) || minStock < 0) return fail(400, { error: 'A valid threshold is required.' });

		const { error: updateError } = await supabase.from('inventory_items').update({ min_stock: minStock }).eq('id', itemId);
		if (updateError) return fail(400, { error: updateError.message });
		return { success: true };
	},

	adjustStock: async ({ request, locals: { supabase, user } }) => {
		const formData = await request.formData();
		const itemId = String(formData.get('itemId') ?? '');
		const type = String(formData.get('type') ?? 'adjust');
		const quantity = Math.round(Number(formData.get('quantity') ?? 0));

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
	}
};
