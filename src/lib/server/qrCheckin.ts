import { createHmac } from 'node:crypto';
import type { SupabaseClient, User } from '@supabase/supabase-js';
import { SUPABASE_SERVICE_ROLE_KEY } from '$env/static/private';
import { getSupabaseAdmin } from './supabaseAdmin';

const BUCKET_MS = 5000;

/**
 * Stateless, rotating clock-in code: an HMAC of the branch's kiosk token and
 * the current 5-second time bucket. No DB row or server-side timer needed to
 * "rotate" it - recomputing the HMAC for the current bucket always yields the
 * same code within that window, and a different one in the next. Verifying
 * checks the current bucket and the previous one, so a code stays valid for
 * up to ~10 seconds - enough time to scan and round-trip without letting an
 * old screenshot of the QR work for long.
 */
function codeForBucket(kioskToken: string, bucket: number): string {
	return createHmac('sha256', SUPABASE_SERVICE_ROLE_KEY).update(`qr-checkin:${kioskToken}:${bucket}`).digest('hex').slice(0, 16);
}

export function currentQrCode(kioskToken: string): string {
	return codeForBucket(kioskToken, Math.floor(Date.now() / BUCKET_MS));
}

export function verifyQrCode(kioskToken: string, code: string): boolean {
	if (!code) return false;
	const bucket = Math.floor(Date.now() / BUCKET_MS);
	return code === codeForBucket(kioskToken, bucket) || code === codeForBucket(kioskToken, bucket - 1);
}

const PAYLOAD_PREFIX = 'SPCHECKIN';

/**
 * The QR encodes an opaque app-specific string, not a URL - scanning it with
 * a generic camera app just shows text, nothing opens. Only this app's own
 * in-camera scanner (see QrScanner.svelte) knows what to do with it, which
 * is the point: no dependence on how a given phone's camera app handles
 * (or fails to handle) QR-encoded links.
 */
export function buildQrPayload(kioskToken: string, code: string): string {
	return `${PAYLOAD_PREFIX}:${kioskToken}:${code}`;
}

export function parseQrPayload(payload: string): { kioskToken: string; code: string } | null {
	const parts = payload.split(':');
	if (parts.length !== 3 || parts[0] !== PAYLOAD_PREFIX) return null;
	const [, kioskToken, code] = parts;
	if (!kioskToken || !code) return null;
	return { kioskToken, code };
}

export type QrCheckinResult =
	| { punched: 'in'; time: string; late: boolean }
	| { punched: 'out'; time: string; workedMinutes: number }
	| { error: string; status: number };

/**
 * Shared by the web kiosk-scanner endpoint and the mobile equivalent - both
 * just need to authenticate the caller (cookie session vs. bearer token) and
 * hand off to this.
 */
export async function handleQrCheckin(supabase: SupabaseClient, user: User | null, payload: string): Promise<QrCheckinResult> {
	if (!user) return { error: 'Not signed in.', status: 401 };

	const parsed = parseQrPayload(payload);
	if (!parsed) return { error: 'That QR code is not a SessionPilot check-in code.', status: 400 };

	const admin = getSupabaseAdmin();
	const { data: branch } = await admin
		.from('branches')
		.select('id, restaurant_id, checkin_method, restaurants(is_locked)')
		.eq('kiosk_token', parsed.kioskToken)
		.maybeSingle();
	if (!branch || branch.checkin_method !== 'qr') return { error: 'This QR code is no longer valid.', status: 404 };
	const restaurant = Array.isArray(branch.restaurants) ? branch.restaurants[0] : branch.restaurants;
	if ((restaurant as { is_locked?: boolean } | null)?.is_locked) return { error: 'This restaurant is currently suspended.', status: 403 };

	if (!verifyQrCode(parsed.kioskToken, parsed.code)) {
		return { error: 'This code has expired - scan the current QR code again.', status: 400 };
	}

	const { data: profile } = await supabase.from('profiles').select('branch_id, employment_status').eq('id', user.id).single();
	if (!profile || profile.employment_status === 'terminated' || profile.branch_id !== branch.id) {
		return { error: "Your account isn't set up to clock in at this branch.", status: 403 };
	}

	const now = new Date();
	const { data: open } = await supabase.from('attendance').select('id, clock_in').eq('profile_id', user.id).is('clock_out', null).maybeSingle();

	if (open) {
		const { error: updateError } = await supabase.from('attendance').update({ clock_out: now.toISOString() }).eq('id', open.id);
		if (updateError) return { error: updateError.message, status: 400 };
		const minutes = Math.max(0, Math.round((now.getTime() - new Date(open.clock_in).getTime()) / 60000));
		return { punched: 'out', time: now.toISOString(), workedMinutes: minutes };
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
	if (insertError) return { error: insertError.message, status: 400 };

	return { punched: 'in', time: now.toISOString(), late: status === 'late' };
}
