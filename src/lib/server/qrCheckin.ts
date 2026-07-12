import { createHmac } from 'node:crypto';
import { SUPABASE_SERVICE_ROLE_KEY } from '$env/static/private';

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
