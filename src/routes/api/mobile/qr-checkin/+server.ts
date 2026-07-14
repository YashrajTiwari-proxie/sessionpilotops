import { json } from '@sveltejs/kit';
import type { RequestHandler } from './$types';
import { handleQrCheckin } from '$lib/server/qrCheckin';

export const POST: RequestHandler = async ({ request, locals: { supabase, user } }) => {
	const body = await request.json().catch(() => null);
	const payload = typeof body?.payload === 'string' ? body.payload : '';

	const result = await handleQrCheckin(supabase, user, payload);
	if ('error' in result) return json({ error: result.error }, { status: result.status });
	return json(result);
};
