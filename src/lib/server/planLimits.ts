import type { SupabaseClient } from '@supabase/supabase-js';

export interface EffectiveLimits {
	tierName: string | null;
	branchLimit: number | null;
	employeeLimit: number | null;
}

/**
 * Resolves branch/employee limits the same way feature flags resolve:
 * a per-restaurant override (restaurants.branch_limit / employee_limit)
 * wins if set, otherwise falls back to the assigned plan tier's limit.
 * null at either layer means unlimited.
 */
export async function getEffectiveLimits(supabase: SupabaseClient, restaurantId: string): Promise<EffectiveLimits> {
	const { data: restaurant } = await supabase
		.from('restaurants')
		.select('branch_limit, employee_limit, plan_tier_id, plan_tiers(name, branch_limit, employee_limit)')
		.eq('id', restaurantId)
		.maybeSingle();

	const tier = Array.isArray(restaurant?.plan_tiers) ? restaurant?.plan_tiers[0] : restaurant?.plan_tiers;

	return {
		tierName: tier?.name ?? null,
		branchLimit: restaurant?.branch_limit ?? tier?.branch_limit ?? null,
		employeeLimit: restaurant?.employee_limit ?? tier?.employee_limit ?? null
	};
}

export async function countBranches(supabase: SupabaseClient, restaurantId: string): Promise<number> {
	const { count } = await supabase.from('branches').select('id', { count: 'exact', head: true }).eq('restaurant_id', restaurantId);
	return count ?? 0;
}

export async function countActiveEmployees(supabase: SupabaseClient, restaurantId: string): Promise<number> {
	const { count } = await supabase
		.from('profiles')
		.select('id', { count: 'exact', head: true })
		.eq('restaurant_id', restaurantId)
		.neq('employment_status', 'terminated');
	return count ?? 0;
}

export function limitReachedMessage(tierName: string | null, limit: number, kind: 'employees' | 'branches'): string {
	const plan = tierName ?? 'current';
	return `You're on the ${plan} plan (up to ${limit} ${kind}). Contact support to upgrade.`;
}
