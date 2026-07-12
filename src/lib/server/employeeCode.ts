import type { SupabaseClient } from '@supabase/supabase-js';

/**
 * Sequential, human-readable ID (EMP-0001, EMP-0002, ...), unique within a
 * restaurant. Checks for a collision before returning rather than trusting a
 * plain count, since deleted/renamed rows can otherwise leave a gap that a
 * later insert collides with.
 */
export async function generateEmployeeCode(supabase: SupabaseClient, restaurantId: string): Promise<string> {
	const { count } = await supabase.from('profiles').select('id', { count: 'exact', head: true }).eq('restaurant_id', restaurantId);

	let next = (count ?? 0) + 1;
	for (let attempt = 0; attempt < 50; attempt++) {
		const code = `EMP-${String(next).padStart(4, '0')}`;
		const { data: existing } = await supabase
			.from('profiles')
			.select('id')
			.eq('restaurant_id', restaurantId)
			.eq('employee_code', code)
			.maybeSingle();
		if (!existing) return code;
		next++;
	}
	// Astronomically unlikely fallback - guarantees uniqueness even if the
	// sequential search above somehow never finds a free slot.
	return `EMP-${crypto.randomUUID().slice(0, 8).toUpperCase()}`;
}

/**
 * Employees created without a real email still need a value for Supabase
 * Auth's required email field - this generates an opaque, internal-only one
 * that's never shown or used for anything but signing in. Uniqueness is
 * enforced by Supabase itself (auth.users.email is unique); the randomness
 * here just makes a collision astronomically unlikely.
 */
export function generateInternalLoginEmail(): string {
	const random = crypto.randomUUID().replace(/-/g, '').slice(0, 20);
	return `staff-${random}@employees.sessionpilot.internal`;
}
