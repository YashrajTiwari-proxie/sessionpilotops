import type { SupabaseClient, User } from '@supabase/supabase-js';

type RestaurantProfile = { restaurant_id?: string | null } | null;

export type IncidentActionResult = { success: true } | { error: string; status: number };

export async function reportIncident(
	supabase: SupabaseClient,
	user: User | null,
	profile: RestaurantProfile,
	params: { type: string; severity: string; branchId: string; description: string; photoPath: string | null }
): Promise<IncidentActionResult> {
	if (!profile?.restaurant_id || !user) return { error: 'No restaurant found for your account.', status: 400 };
	if (!params.description.trim()) return { error: 'Describe what happened.', status: 400 };

	const { error: insertError } = await supabase.from('incidents').insert({
		restaurant_id: profile.restaurant_id,
		branch_id: params.branchId || null,
		type: params.type,
		severity: params.severity,
		description: params.description.trim(),
		photo_path: params.photoPath,
		reported_by: user.id
	});
	if (insertError) return { error: insertError.message, status: 400 };
	return { success: true };
}
