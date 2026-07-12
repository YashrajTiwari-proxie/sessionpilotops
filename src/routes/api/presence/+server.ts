import { json } from '@sveltejs/kit';
import type { RequestHandler } from './$types';

export const POST: RequestHandler = async ({ locals: { supabase, user } }) => {
	if (!user) return json({ ok: false }, { status: 401 });

	await supabase.from('profiles').update({ last_seen_at: new Date().toISOString() }).eq('id', user.id);
	return json({ ok: true });
};
