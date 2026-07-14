import { json } from '@sveltejs/kit';
import type { RequestHandler } from './$types';
import { getFeatureFlags } from '$lib/server/features';

function unwrap<T>(value: T | T[] | null): T | null {
	return Array.isArray(value) ? (value[0] ?? null) : value;
}

/**
 * Mobile's equivalent of the root + (app) layout server loads combined - the
 * data every screen needs at login time. Unlike those loads, it never
 * redirects (e.g. for a locked restaurant or a super-admin account); the
 * client is expected to read `restaurant.is_locked`/`profile.is_super_admin`
 * and react itself.
 */
export const GET: RequestHandler = async ({ locals: { supabase, user } }) => {
	if (!user) {
		return json({ error: 'Not authenticated' }, { status: 401 });
	}

	const { data: profile } = await supabase.from('profiles').select('*').eq('id', user.id).single();

	if (!profile?.restaurant_id) {
		const featureFlags = await getFeatureFlags(supabase, null);
		return json({ profile, restaurant: null, featureFlags, urgentAnnouncements: [], hasUnreadChat: false });
	}

	const restaurantRes = await supabase
		.from('restaurants')
		.select('id, currency, time_format, is_locked, locked_reason')
		.eq('id', profile.restaurant_id)
		.single();
	const restaurant = restaurantRes.data;

	const featureFlags = await getFeatureFlags(supabase, profile.restaurant_id);

	const since = new Date();
	since.setDate(since.getDate() - 3);

	const [urgentRes, receiptsRes, recentMsgsRes] = await Promise.all([
		supabase
			.from('announcements')
			.select('id, title, body, created_at, created_by, profiles(full_name)')
			.eq('urgent', true)
			.gte('created_at', since.toISOString())
			.order('created_at', { ascending: false }),
		supabase.from('chat_read_receipts').select('conversation_id, last_read_at').eq('profile_id', user.id),
		supabase.from('chat_messages').select('conversation_id, sender_id, created_at').order('created_at', { ascending: false }).limit(200)
	]);

	const urgentAnnouncements = (urgentRes.data ?? [])
		.filter((a) => a.created_by !== user.id)
		.map((a) => ({
			id: a.id,
			title: a.title,
			body: a.body,
			createdAt: a.created_at,
			authorName: unwrap(a.profiles)?.full_name ?? 'Manager'
		}));

	const lastReadByConv = new Map((receiptsRes.data ?? []).map((r) => [r.conversation_id, r.last_read_at]));
	const seenConv = new Set<string>();
	let hasUnreadChat = false;
	for (const m of recentMsgsRes.data ?? []) {
		if (seenConv.has(m.conversation_id)) continue;
		seenConv.add(m.conversation_id);
		if (m.sender_id === user.id) continue;
		const lastRead = lastReadByConv.get(m.conversation_id);
		if (!lastRead || new Date(m.created_at) > new Date(lastRead)) {
			hasUnreadChat = true;
			break;
		}
	}

	return json({ profile, restaurant, featureFlags, urgentAnnouncements, hasUnreadChat });
};
