import { error, json } from '@sveltejs/kit';
import type { RequestHandler } from './$types';
import { handleQrCheckin } from '$lib/server/qrCheckin';

// Called by the in-app camera scanner (QrScanner.svelte) once it decodes a
// code - never reachable by scanning with a phone's own camera/QR app, since
// the QR encodes an opaque payload, not a URL. Runs the same clock in/out
// logic as the PIN kiosk and the regular attendance actions, just keyed off
// the scanned code instead of a PIN or a button press.
export const POST: RequestHandler = async ({ request, locals: { supabase, user } }) => {
	const body = await request.json().catch(() => null);
	const payload = typeof body?.payload === 'string' ? body.payload : '';

	const result = await handleQrCheckin(supabase, user, payload);
	if ('error' in result) error(result.status, result.error);
	return json(result);
};
