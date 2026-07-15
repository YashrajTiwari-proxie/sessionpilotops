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
