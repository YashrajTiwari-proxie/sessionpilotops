import { json } from '@sveltejs/kit';
import type { RequestHandler } from './$types';
import { loadFoodSafety, logTemperature } from '$lib/server/foodSafetyLogs';
import type { TemperatureArea } from '$lib/types';

export const GET: RequestHandler = async ({ locals: { supabase, user } }) => {
	if (!user) return json({ error: 'Not authenticated' }, { status: 401 });

	const { data: profile } = await supabase.from('profiles').select('restaurant_id').eq('id', user.id).single();
	const data = await loadFoodSafety(supabase, profile);
	return json(data);
};

export const POST: RequestHandler = async ({ request, locals: { supabase, user } }) => {
	if (!user) return json({ error: 'Not authenticated' }, { status: 401 });

	const body = await request.json().catch(() => ({}) as Record<string, unknown>);
	const result = await logTemperature(supabase, user, {
		branchId: String(body?.branchId ?? ''),
		area: String(body?.area ?? '') as TemperatureArea,
		valueC: Number(body?.valueC)
	});

	if ('error' in result) return json({ error: result.error }, { status: result.status });
	return json({ success: true });
};
