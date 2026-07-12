import { fail } from '@sveltejs/kit';
import type { Actions, PageServerLoad } from './$types';
import { loadOwnProfile } from '$lib/server/profile';

const STOCK_ROLES = ['owner', 'ops_manager', 'manager', 'supervisor'];
const MANAGER_ROLES = ['owner', 'ops_manager', 'manager'];

export const load: PageServerLoad = async ({ locals: { supabase }, parent }) => {
	const { profile } = await parent();
	const canManage = Boolean(profile && STOCK_ROLES.includes(profile.role));
	const canManageItems = Boolean(profile && MANAGER_ROLES.includes(profile.role));

	const [itemsRes, branchesRes, wasteRes, requestsRes] = await Promise.all([
		supabase.from('inventory_items').select('*').order('name'),
		supabase.from('branches').select('id, name').eq('restaurant_id', profile?.restaurant_id ?? ''),
		supabase.from('waste_logs').select('*, inventory_items(name), profiles(full_name)').order('created_at', { ascending: false }).limit(30),
		supabase
			.from('inventory_requests')
			.select('*, requester:profiles!inventory_requests_requested_by_fkey(full_name), completer:profiles!inventory_requests_completed_by_fkey(full_name)')
			.order('requested_at', { ascending: false })
			.limit(100)
	]);

	return {
		items: itemsRes.data ?? [],
		branches: branchesRes.data ?? [],
		wasteLogs: wasteRes.data ?? [],
		requests: requestsRes.data ?? [],
		canManage,
		canManageItems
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

	updateThreshold: async ({ request, locals: { supabase, user } }) => {
		const profile = await loadOwnProfile(supabase, user);
		if (!profile || !MANAGER_ROLES.includes(profile.role)) {
			return fail(403, { error: 'Only owners and managers can change stock thresholds.' });
		}

		const formData = await request.formData();
		const itemId = String(formData.get('itemId') ?? '');
		const minStock = Number(formData.get('minStock') ?? 0);
		if (!itemId || Number.isNaN(minStock) || minStock < 0) return fail(400, { error: 'A valid threshold is required.' });

		const { error: updateError } = await supabase.from('inventory_items').update({ min_stock: minStock }).eq('id', itemId);
		if (updateError) return fail(400, { error: updateError.message });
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
	},

	createRequest: async ({ request, locals: { supabase, user } }) => {
		const profile = await loadOwnProfile(supabase, user);
		if (!user || !profile?.restaurant_id) return fail(401, { error: 'Not authenticated.' });

		const formData = await request.formData();
		const itemName = String(formData.get('itemName') ?? '').trim();
		const quantity = Number(formData.get('quantity') ?? 0);
		const unit = String(formData.get('unit') ?? '').trim();
		const reason = String(formData.get('reason') ?? 'missing');
		const note = String(formData.get('note') ?? '').trim();

		if (!itemName || !quantity || quantity <= 0) {
			return fail(400, { error: 'Item name and a quantity greater than 0 are required.' });
		}

		const { error: insertError } = await supabase.from('inventory_requests').insert({
			restaurant_id: profile.restaurant_id,
			branch_id: profile.branch_id,
			item_name: itemName,
			quantity,
			unit: unit || 'kg',
			reason,
			note: note || null,
			requested_by: user.id
		});

		if (insertError) return fail(400, { error: insertError.message });
		return { success: true };
	},

	markCompleted: async ({ request, locals: { supabase, user } }) => {
		const profile = await loadOwnProfile(supabase, user);
		if (!profile || !MANAGER_ROLES.includes(profile.role)) {
			return fail(403, { error: 'Only owners and managers can mark requests completed.' });
		}

		const formData = await request.formData();
		const id = String(formData.get('id') ?? '');
		if (!id || !user) return fail(400, { error: 'Missing request.' });

		const { error: updateError } = await supabase
			.from('inventory_requests')
			.update({ status: 'completed', completed_by: user.id, completed_at: new Date().toISOString() })
			.eq('id', id);

		if (updateError) return fail(400, { error: updateError.message });
		return { success: true };
	}
};
