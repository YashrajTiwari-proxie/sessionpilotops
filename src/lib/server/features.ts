import type { SupabaseClient } from '@supabase/supabase-js';
import { FEATURE_KEYS } from '$lib/features';

/**
 * Resolves in three layers, each overriding the last: every key defaults to
 * enabled; the restaurant's plan tier (if any) sets its own defaults on top
 * of that; then restaurant_feature_flags - the super admin's per-restaurant
 * fine-tuning - wins over everything.
 */
export async function getFeatureFlags(
	supabase: SupabaseClient,
	restaurantId: string | null | undefined
): Promise<Record<string, boolean>> {
	const flags: Record<string, boolean> = {};
	for (const f of FEATURE_KEYS) flags[f.key] = f.defaultEnabled ?? true;
	if (!restaurantId) return flags;

	const { data: restaurant } = await supabase.from('restaurants').select('plan_tier_id').eq('id', restaurantId).maybeSingle();
	if (restaurant?.plan_tier_id) {
		const { data: tierRows } = await supabase
			.from('plan_tier_features')
			.select('feature_key, enabled')
			.eq('plan_tier_id', restaurant.plan_tier_id);
		for (const row of tierRows ?? []) flags[row.feature_key] = row.enabled;
	}

	const { data: overrideRows } = await supabase
		.from('restaurant_feature_flags')
		.select('feature_key, enabled')
		.eq('restaurant_id', restaurantId);
	for (const row of overrideRows ?? []) {
		flags[row.feature_key] = row.enabled;
	}
	return flags;
}
