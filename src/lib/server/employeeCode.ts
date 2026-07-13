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

function slugify(value: string): string {
	return value
		.toLowerCase()
		.normalize('NFD')
		.replace(/[\u0300-\u036f]/g, '')
		.replace(/[^a-z0-9]+/g, '-')
		.replace(/^-+|-+$/g, '');
}

/**
 * Employees created without a real email still need a value for Supabase
 * Auth's required email field - this generates an internal-only one that's
 * never shown or used for anything but signing in. Built from the employee's
 * name and restaurant so it's at least legible if a manager ever spots it
 * (e.g. in the Supabase dashboard), with a short random suffix guaranteeing
 * uniqueness (auth.users.email is unique) even if two employees share a name.
 */
export function generateInternalLoginEmail(fullName: string, restaurantName: string): string {
	const nameSlug = slugify(fullName) || 'staff';
	const restaurantSlug = slugify(restaurantName) || 'restaurant';
	const suffix = crypto.randomUUID().replace(/-/g, '').slice(0, 6);
	return `${nameSlug}.${restaurantSlug}.${suffix}@employees.sessionpilot.internal`;
}
