import { fail } from '@sveltejs/kit';
import type { Actions, PageServerLoad } from './$types';
import { loadFoodSafety, logTemperature } from '$lib/server/foodSafetyLogs';
import type { TemperatureArea } from '$lib/types';

export const load: PageServerLoad = async ({ locals: { supabase }, parent }) => {
	const { profile } = await parent();
	return loadFoodSafety(supabase, profile);
};

export const actions: Actions = {
	logTemperature: async ({ request, locals: { supabase, user } }) => {
		const formData = await request.formData();
		const branchId = String(formData.get('branchId') ?? '');
		const area = String(formData.get('area') ?? '') as TemperatureArea;
		const valueC = Number(formData.get('valueC'));

		const result = await logTemperature(supabase, user, { branchId, area, valueC });
		if ('error' in result) return fail(result.status, { error: result.error });
		return { success: true };
	}
};
