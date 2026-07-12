import { json, error } from '@sveltejs/kit';
import QRCode from 'qrcode';
import type { RequestHandler } from './$types';
import { getSupabaseAdmin } from '$lib/server/supabaseAdmin';
import { buildQrPayload, currentQrCode } from '$lib/server/qrCheckin';

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

// Polled by the kiosk display every 5 seconds - each request naturally picks
// up the current time bucket's code, so "rotating" the QR is just re-fetching.
// The QR encodes an opaque code, not a URL - it's only ever read by this
// app's own in-camera scanner (see QrScanner.svelte), not a phone's generic
// camera/QR app, so there's no dependence on how that app handles links.
export const GET: RequestHandler = async ({ params }) => {
	if (!UUID_RE.test(params.token)) error(404, 'Invalid kiosk link.');

	const { data: branch } = await getSupabaseAdmin()
		.from('branches')
		.select('checkin_method, restaurants(is_locked)')
		.eq('kiosk_token', params.token)
		.maybeSingle();

	if (!branch || branch.checkin_method !== 'qr') error(404, 'QR check-in is not enabled for this branch.');
	const restaurant = Array.isArray(branch.restaurants) ? branch.restaurants[0] : branch.restaurants;
	if ((restaurant as { is_locked?: boolean } | null)?.is_locked) error(403, 'This restaurant is currently suspended.');

	const payload = buildQrPayload(params.token, currentQrCode(params.token));
	const dataUrl = await QRCode.toDataURL(payload, { width: 320, margin: 1 });

	return json({ dataUrl, refreshMs: 5000 });
};
