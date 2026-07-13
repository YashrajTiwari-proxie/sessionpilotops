import type { SupabaseClient } from '@supabase/supabase-js';
import type { EmployeeCardSettings } from '$lib/types';

const DEFAULTS: Omit<EmployeeCardSettings, 'restaurant_id'> = {
	color: '#f48d16',
	show_role: true,
	show_branch: true,
	show_phone: true,
	show_email: true,
	show_employee_code: true
};

export async function loadEmployeeCardSettings(supabase: SupabaseClient, restaurantId: string | null | undefined): Promise<EmployeeCardSettings> {
	if (!restaurantId) return { restaurant_id: '', ...DEFAULTS };

	const { data } = await supabase.from('employee_card_settings').select('*').eq('restaurant_id', restaurantId).maybeSingle();
	return data ?? { restaurant_id: restaurantId, ...DEFAULTS };
}
