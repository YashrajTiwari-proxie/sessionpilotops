import { error, json } from '@sveltejs/kit';
import type { RequestHandler } from './$types';
import { getSupabaseAdmin } from '$lib/server/supabaseAdmin';
import { parseQrPayload, verifyQrCode } from '$lib/server/qrCheckin';

// Called by the in-app camera scanner (QrScanner.svelte) once it decodes a
// code - never reachable by scanning with a phone's own camera/QR app, since
// the QR encodes an opaque payload, not a URL. Runs the same clock in/out
// logic as the PIN kiosk and the regular attendance actions, just keyed off
// the scanned code instead of a PIN or a button press.
export const POST: RequestHandler = async ({ request, locals: { supabase, user } }) => {
	if (!user) error(401, 'Not signed in.');

	const body = await request.json().catch(() => null);
	const payload = typeof body?.payload === 'string' ? body.payload : '';
	const parsed = parseQrPayload(payload);
	if (!parsed) error(400, 'That QR code is not a SessionPilot check-in code.');

	const admin = getSupabaseAdmin();
	const { data: branch } = await admin
		.from('branches')
		.select('id, restaurant_id, checkin_method, restaurants(is_locked)')
		.eq('kiosk_token', parsed.kioskToken)
		.maybeSingle();
	if (!branch || branch.checkin_method !== 'qr') error(404, 'This QR code is no longer valid.');
	const restaurant = Array.isArray(branch.restaurants) ? branch.restaurants[0] : branch.restaurants;
	if ((restaurant as { is_locked?: boolean } | null)?.is_locked) error(403, 'This restaurant is currently suspended.');

	if (!verifyQrCode(parsed.kioskToken, parsed.code)) {
		error(400, 'This code has expired - scan the current QR code again.');
	}

	const { data: profile } = await supabase.from('profiles').select('branch_id, employment_status').eq('id', user.id).single();
	if (!profile || profile.employment_status === 'terminated' || profile.branch_id !== branch.id) {
		error(403, "Your account isn't set up to clock in at this branch.");
	}

	const now = new Date();
	const { data: open } = await supabase.from('attendance').select('id, clock_in').eq('profile_id', user.id).is('clock_out', null).maybeSingle();

	if (open) {
		const { error: updateError } = await supabase.from('attendance').update({ clock_out: now.toISOString() }).eq('id', open.id);
		if (updateError) error(400, updateError.message);
		const minutes = Math.max(0, Math.round((now.getTime() - new Date(open.clock_in).getTime()) / 60000));
		return json({ punched: 'out', time: now.toISOString(), workedMinutes: minutes });
	}

	const { data: activeShift } = await supabase
		.from('shifts')
		.select('start_time')
		.eq('profile_id', user.id)
		.lte('start_time', new Date(now.getTime() + 60 * 60 * 1000).toISOString())
		.gte('end_time', now.toISOString())
		.maybeSingle();

	let status = 'normal';
	if (activeShift && now.getTime() - new Date(activeShift.start_time).getTime() > 10 * 60 * 1000) status = 'late';

	const { error: insertError } = await supabase.from('attendance').insert({
		profile_id: user.id,
		branch_id: branch.id,
		clock_in: now.toISOString(),
		method: 'qr',
		status
	});
	if (insertError) error(400, insertError.message);

	return json({ punched: 'in', time: now.toISOString(), late: status === 'late' });
};
