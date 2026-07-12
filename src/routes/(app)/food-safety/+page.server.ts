import { fail } from '@sveltejs/kit';
import type { Actions, PageServerLoad } from './$types';
import { isCriticalTemperature } from '$lib/foodSafety';
import type { TemperatureArea } from '$lib/types';

export const load: PageServerLoad = async ({ locals: { supabase }, parent }) => {
	const { profile } = await parent();

	const [logsRes, branchesRes] = await Promise.all([
		supabase.from('temperature_logs').select('*, profiles(full_name)').order('created_at', { ascending: false }).limit(50),
		supabase.from('branches').select('id, name').eq('restaurant_id', profile?.restaurant_id ?? '')
	]);

	return { logs: logsRes.data ?? [], branches: branchesRes.data ?? [] };
};

export const actions: Actions = {
	logTemperature: async ({ request, locals: { supabase, user } }) => {
		const formData = await request.formData();
		const branchId = String(formData.get('branchId') ?? '');
		const area = String(formData.get('area') ?? '') as TemperatureArea;
		const valueC = Number(formData.get('valueC'));

		if (!branchId || !area || Number.isNaN(valueC)) {
			return fail(400, { error: 'All fields are required.' });
		}
		if (!user) return fail(401, { error: 'Not authenticated.' });

		const { error: insertError } = await supabase.from('temperature_logs').insert({
			branch_id: branchId,
			area,
			value_c: valueC,
			recorded_by: user.id,
			is_critical: isCriticalTemperature(area, valueC)
		});

		if (insertError) return fail(400, { error: insertError.message });
		return { success: true };
	}
};
