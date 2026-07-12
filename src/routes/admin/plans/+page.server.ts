import { fail } from '@sveltejs/kit';
import type { Actions, PageServerLoad } from './$types';
import { FEATURE_KEYS } from '$lib/features';

export const load: PageServerLoad = async ({ locals: { supabase } }) => {
	const [tiersRes, featuresRes, restaurantsRes] = await Promise.all([
		supabase.from('plan_tiers').select('*').order('sort_order'),
		supabase.from('plan_tier_features').select('*'),
		supabase.from('restaurants').select('id, plan_tier_id')
	]);

	const featuresByTier = new Map<string, Record<string, boolean>>();
	for (const row of featuresRes.data ?? []) {
		const m = featuresByTier.get(row.plan_tier_id) ?? {};
		m[row.feature_key] = row.enabled;
		featuresByTier.set(row.plan_tier_id, m);
	}

	const restaurantCountByTier = new Map<string, number>();
	for (const r of restaurantsRes.data ?? []) {
		if (!r.plan_tier_id) continue;
		restaurantCountByTier.set(r.plan_tier_id, (restaurantCountByTier.get(r.plan_tier_id) ?? 0) + 1);
	}

	const tiers = (tiersRes.data ?? []).map((t) => ({
		...t,
		restaurantCount: restaurantCountByTier.get(t.id) ?? 0,
		features: FEATURE_KEYS.map((f) => ({ ...f, enabled: featuresByTier.get(t.id)?.[f.key] ?? true }))
	}));

	return { tiers };
};

export const actions: Actions = {
	createTier: async ({ request, locals: { supabase } }) => {
		const formData = await request.formData();
		const name = String(formData.get('name') ?? '').trim();
		if (!name) return fail(400, { error: 'Give the plan a name.' });

		const { data: highest } = await supabase.from('plan_tiers').select('sort_order').order('sort_order', { ascending: false }).limit(1).maybeSingle();
		const { data: tier, error: insertError } = await supabase
			.from('plan_tiers')
			.insert({ name, sort_order: (highest?.sort_order ?? 0) + 1 })
			.select()
			.single();
		if (insertError || !tier) return fail(400, { error: insertError?.message ?? 'Could not create plan.' });

		const { error: seedError } = await supabase
			.from('plan_tier_features')
			.insert(FEATURE_KEYS.map((f) => ({ plan_tier_id: tier.id, feature_key: f.key, enabled: true })));
		if (seedError) return fail(400, { error: seedError.message });
		return { success: true };
	},

	updateFeatures: async ({ request, locals: { supabase } }) => {
		const formData = await request.formData();
		const tierId = String(formData.get('tierId') ?? '');
		if (!tierId) return fail(400, { error: 'Missing plan.' });

		const rows = FEATURE_KEYS.map((f) => ({ plan_tier_id: tierId, feature_key: f.key, enabled: formData.get(f.key) === 'on' }));
		const { error: upsertError } = await supabase.from('plan_tier_features').upsert(rows, { onConflict: 'plan_tier_id,feature_key' });
		if (upsertError) return fail(400, { error: upsertError.message });
		return { success: true, savedTierId: tierId };
	},

	renameTier: async ({ request, locals: { supabase } }) => {
		const formData = await request.formData();
		const id = String(formData.get('id') ?? '');
		const name = String(formData.get('name') ?? '').trim();
		if (!name) return fail(400, { error: 'Name is required.' });

		const { error: updateError } = await supabase.from('plan_tiers').update({ name }).eq('id', id);
		if (updateError) return fail(400, { error: updateError.message });
		return { success: true };
	},

	updateLimits: async ({ request, locals: { supabase } }) => {
		const formData = await request.formData();
		const id = String(formData.get('id') ?? '');
		const branchLimitRaw = String(formData.get('branchLimit') ?? '').trim();
		const employeeLimitRaw = String(formData.get('employeeLimit') ?? '').trim();

		const { error: updateError } = await supabase
			.from('plan_tiers')
			.update({
				branch_limit: branchLimitRaw ? Number(branchLimitRaw) : null,
				employee_limit: employeeLimitRaw ? Number(employeeLimitRaw) : null
			})
			.eq('id', id);
		if (updateError) return fail(400, { error: updateError.message });
		return { success: true, savedLimitsFor: id };
	},

	deleteTier: async ({ request, locals: { supabase } }) => {
		const formData = await request.formData();
		const id = String(formData.get('id') ?? '');
		const { error: deleteError } = await supabase.from('plan_tiers').delete().eq('id', id);
		if (deleteError) return fail(400, { error: 'This plan is still assigned to at least one restaurant - reassign them first.' });
		return { success: true };
	}
};
