import type { SupabaseClient } from '@supabase/supabase-js';
import { FEATURE_KEYS } from '$lib/features';

/**
 * First two layers only: every key defaults to enabled, then the plan
 * tier's own defaults (if any) win on top of that. Used both by
 * getFeatureFlags (which layers per-restaurant overrides on top of this)
 * and by anywhere that needs to know what a tier itself resolves to,
 * independent of any specific restaurant's overrides - e.g. to diff a
 * submitted "Feature flags" form against the tier's baseline instead of
 * always writing hard overrides.
 */
export async function getTierBaseline(supabase: SupabaseClient, tierId: string | null | undefined): Promise<Record<string, boolean>> {
	const flags: Record<string, boolean> = {};
	for (const f of FEATURE_KEYS) flags[f.key] = f.defaultEnabled ?? true;
	if (!tierId) return flags;

	const { data: tierRows } = await supabase.from('plan_tier_features').select('feature_key, enabled').eq('plan_tier_id', tierId);
	for (const row of tierRows ?? []) flags[row.feature_key] = row.enabled;
	return flags;
}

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
	if (!restaurantId) return getTierBaseline(supabase, null);

	const { data: restaurant } = await supabase.from('restaurants').select('plan_tier_id').eq('id', restaurantId).maybeSingle();
	const flags = await getTierBaseline(supabase, restaurant?.plan_tier_id);

	const { data: overrideRows } = await supabase
		.from('restaurant_feature_flags')
		.select('feature_key, enabled')
		.eq('restaurant_id', restaurantId);
	for (const row of overrideRows ?? []) {
		flags[row.feature_key] = row.enabled;
	}
	return flags;
}
