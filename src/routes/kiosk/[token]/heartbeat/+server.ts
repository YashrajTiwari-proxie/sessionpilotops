import { json } from '@sveltejs/kit';
import type { RequestHandler } from './$types';
import { getSupabaseAdmin } from '$lib/server/supabaseAdmin';

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export const POST: RequestHandler = async ({ params }) => {
	if (!UUID_RE.test(params.token ?? '')) return json({ ok: false }, { status: 400 });

	const admin = getSupabaseAdmin();
	await admin.from('branches').update({ kiosk_last_seen_at: new Date().toISOString() }).eq('kiosk_token', params.token);
	return json({ ok: true });
};
