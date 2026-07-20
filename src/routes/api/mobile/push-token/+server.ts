import { json } from '@sveltejs/kit';
import type { RequestHandler } from './$types';

export const POST: RequestHandler = async ({ request, locals: { supabase, user } }) => {
	if (!user) return json({ error: 'Not authenticated' }, { status: 401 });

	const body = await request.json().catch(() => ({}) as Record<string, unknown>);
	const action = body?.action;

	if (action === 'register') {
		const platform = body?.platform;
		const token = body?.token;
		if (platform !== 'ios' && platform !== 'android') return json({ error: 'Invalid platform' }, { status: 400 });
		if (typeof token !== 'string' || !token) return json({ error: 'Missing token' }, { status: 400 });

		const { error } = await supabase.from('push_tokens').upsert({ profile_id: user.id, platform, token }, { onConflict: 'profile_id,token' });
		if (error) return json({ error: error.message }, { status: 400 });

		// One active device at a time per account - a device that's never
		// explicitly logged out (lost phone, force-quit, an old install just
		// left behind) would otherwise keep receiving pushes forever, since
		// nothing tells its token to go away on its own. Registering a new
		// device is a stronger, self-healing signal than relying on every
		// other device to have cleanly deregistered - it doesn't depend on
		// the old device cooperating at all.
		await supabase.from('push_tokens').delete().eq('profile_id', user.id).neq('token', token);

		return json({ success: true });
	}

	if (action === 'unregister') {
		const token = body?.token;
		if (typeof token !== 'string' || !token) return json({ error: 'Missing token' }, { status: 400 });

		const { error } = await supabase.from('push_tokens').delete().eq('profile_id', user.id).eq('token', token);
		if (error) return json({ error: error.message }, { status: 400 });
		return json({ success: true });
	}

	return json({ error: 'Unknown action' }, { status: 400 });
};
