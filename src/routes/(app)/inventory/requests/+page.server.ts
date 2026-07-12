import { fail } from '@sveltejs/kit';
import type { Actions, PageServerLoad } from './$types';
import { loadOwnProfile } from '$lib/server/profile';

const MANAGER_ROLES = ['owner', 'ops_manager', 'manager'];

export const load: PageServerLoad = async ({ locals: { supabase }, parent }) => {
	const { profile } = await parent();
	const canManage = Boolean(profile && MANAGER_ROLES.includes(profile.role));

	const [requestsRes, branchesRes] = await Promise.all([
		supabase
			.from('inventory_requests')
			.select('*, requester:profiles!inventory_requests_requested_by_fkey(full_name), completer:profiles!inventory_requests_completed_by_fkey(full_name)')
			.order('requested_at', { ascending: false })
			.limit(100),
		supabase.from('branches').select('id, name').eq('restaurant_id', profile?.restaurant_id ?? '')
	]);

	return { requests: requestsRes.data ?? [], branches: branchesRes.data ?? [], canManage };
};

export const actions: Actions = {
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
