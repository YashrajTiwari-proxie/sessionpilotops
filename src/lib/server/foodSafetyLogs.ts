import type { SupabaseClient, User } from '@supabase/supabase-js';
import { isCriticalTemperature } from '$lib/foodSafety';
import type { TemperatureArea } from '$lib/types';

type RestaurantProfile = { restaurant_id?: string | null } | null;

export async function loadFoodSafety(supabase: SupabaseClient, profile: RestaurantProfile) {
	const [logsRes, branchesRes] = await Promise.all([
		supabase.from('temperature_logs').select('*, profiles(full_name)').order('created_at', { ascending: false }).limit(50),
		supabase.from('branches').select('id, name').eq('restaurant_id', profile?.restaurant_id ?? '')
	]);

	return { logs: logsRes.data ?? [], branches: branchesRes.data ?? [] };
}

export type FoodSafetyActionResult = { success: true } | { error: string; status: number };

export async function logTemperature(
	supabase: SupabaseClient,
	user: User | null,
	params: { branchId: string; area: TemperatureArea; valueC: number }
): Promise<FoodSafetyActionResult> {
	if (!params.branchId || !params.area || Number.isNaN(params.valueC)) {
		return { error: 'All fields are required.', status: 400 };
	}
	if (!user) return { error: 'Not authenticated.', status: 401 };

	const { error: insertError } = await supabase.from('temperature_logs').insert({
		branch_id: params.branchId,
		area: params.area,
		value_c: params.valueC,
		recorded_by: user.id,
		is_critical: isCriticalTemperature(params.area, params.valueC)
	});

	if (insertError) return { error: insertError.message, status: 400 };
	return { success: true };
}
