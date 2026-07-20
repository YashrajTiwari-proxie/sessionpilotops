import type { RealtimeChannel, Session, User } from '@supabase/supabase-js';
import type { Profile, Restaurant } from '$shared/types';
import { getSupabase } from './mobileSupabase';
import { api, ApiError } from './api';
import { registerAndSyncPushToken, deregisterPushToken } from './push.svelte';

export type Bootstrap = {
	profile: Profile | null;
	restaurant: Pick<Restaurant, 'id' | 'currency' | 'time_format' | 'is_locked' | 'locked_reason'> | null;
	featureFlags: Record<string, boolean>;
	urgentAnnouncements: { id: string; title: string; body: string; createdAt: string; authorName: string }[];
	hasUnreadChat: boolean;
};

let session = $state<Session | null>(null);
let user = $state<User | null>(null);
let bootstrap = $state<Bootstrap | null>(null);
let initializing = $state(true);

async function loadBootstrap() {
	bootstrap = await api.get<Bootstrap>('/api/mobile/bootstrap');
}

// The bottom-nav unread dot otherwise only reflects whatever was true at
// boot/login time (loadBootstrap() only ever runs once per session) - a
// message arriving while you're anywhere else in the app (dashboard, tasks,
// etc.) wouldn't show up until a full restart. A lightweight realtime
// subscription keeps just that one flag live; the actual chat list/thread
// screens already have their own realtime subscriptions for the message
// content itself.
let chatUnreadChannel: RealtimeChannel | null = null;

async function subscribeToChatUnread(userId: string) {
	if (chatUnreadChannel) return;
	const supabase = await getSupabase();
	chatUnreadChannel = supabase
		.channel('global-chat-unread')
		.on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'chat_messages' }, (payload) => {
			const row = payload.new as { sender_id: string };
			if (row.sender_id !== userId && bootstrap && !bootstrap.hasUnreadChat) {
				bootstrap = { ...bootstrap, hasUnreadChat: true };
			}
		})
		.subscribe();
}

async function unsubscribeFromChatUnread() {
	const channel = chatUnreadChannel;
	chatUnreadChannel = null;
	if (channel) await channel.unsubscribe();
}

// Mirrors subscribeToChatUnread - without this, a new urgent announcement
// only shows up (via UrgentAnnouncementPopup) after the next full
// bootstrap load (app restart/login), not while the user already has the
// app open. /api/mobile/bootstrap's own urgentAnnouncements query excludes
// self-authored ones and resolves authorName via a profiles join; this
// mirrors both since postgres_changes payloads only carry the raw row.
let urgentAnnouncementsChannel: RealtimeChannel | null = null;
let urgentAnnouncementsPollId: ReturnType<typeof setInterval> | null = null;

function mergeUrgentAnnouncement(row: { id: string; title: string; body: string | null; created_at: string }, authorName: string) {
	if (!bootstrap || bootstrap.urgentAnnouncements.some((a) => a.id === row.id)) return;
	bootstrap = {
		...bootstrap,
		urgentAnnouncements: [{ id: row.id, title: row.title, body: row.body ?? '', createdAt: row.created_at, authorName }, ...bootstrap.urgentAnnouncements]
	};
}

// The chat thread screen's own realtime subscription has a documented note
// that Supabase Realtime can silently drop a connection or (as observed
// with this table specifically) just never deliver postgres_changes at all
// depending on the self-hosted instance's publication/replication state -
// so this can't be the only mechanism. A cheap poll is the fallback that
// guarantees an urgent announcement surfaces within one interval regardless
// of whatever is wrong with realtime for a given device/table.
async function pollUrgentAnnouncements(userId: string, restaurantId: string) {
	const supabase = await getSupabase();
	const since = new Date();
	since.setDate(since.getDate() - 3);

	const { data } = await supabase
		.from('announcements')
		.select('id, title, body, created_at, created_by, profiles(full_name)')
		.eq('restaurant_id', restaurantId)
		.eq('urgent', true)
		.gte('created_at', since.toISOString())
		.order('created_at', { ascending: false });

	for (const row of data ?? []) {
		if (row.created_by === userId) continue;
		const author = Array.isArray(row.profiles) ? row.profiles[0] : row.profiles;
		mergeUrgentAnnouncement(row, author?.full_name ?? 'Manager');
	}
}

async function subscribeToUrgentAnnouncements(userId: string, restaurantId: string) {
	if (urgentAnnouncementsChannel) return;
	const supabase = await getSupabase();
	urgentAnnouncementsChannel = supabase
		.channel('global-urgent-announcements')
		.on(
			'postgres_changes',
			{ event: 'INSERT', schema: 'public', table: 'announcements', filter: `restaurant_id=eq.${restaurantId}` },
			async (payload) => {
				const row = payload.new as { id: string; title: string; body: string | null; urgent: boolean; created_by: string; created_at: string };
				if (!row.urgent || row.created_by === userId) return;

				const { data: author } = await supabase.from('profiles').select('full_name').eq('id', row.created_by).single();
				mergeUrgentAnnouncement(row, author?.full_name ?? 'Manager');
			}
		)
		.subscribe();

	pollUrgentAnnouncements(userId, restaurantId).catch(() => {});
	urgentAnnouncementsPollId = setInterval(() => {
		pollUrgentAnnouncements(userId, restaurantId).catch(() => {});
	}, 15000);
}

async function unsubscribeFromUrgentAnnouncements() {
	const channel = urgentAnnouncementsChannel;
	urgentAnnouncementsChannel = null;
	if (channel) await channel.unsubscribe();

	if (urgentAnnouncementsPollId) clearInterval(urgentAnnouncementsPollId);
	urgentAnnouncementsPollId = null;
}

export const auth = {
	get session() {
		return session;
	},
	get user() {
		return user;
	},
	get bootstrap() {
		return bootstrap;
	},
	get initializing() {
		return initializing;
	},

	/** Lets a screen that actually knows the ground truth (e.g. the chat list,
	 * after computing which conversations are unread) reconcile the nav badge -
	 * the realtime subscription above can only ever flip it to true, not clear
	 * it, since clearing requires knowing whether *every* conversation is read. */
	setHasUnreadChat(value: boolean) {
		if (bootstrap && bootstrap.hasUnreadChat !== value) {
			bootstrap = { ...bootstrap, hasUnreadChat: value };
		}
	},

	async init() {
		try {
			const supabase = await getSupabase();
			const { data } = await supabase.auth.getSession();
			session = data.session;
			user = data.session?.user ?? null;

			if (session) {
				try {
					await loadBootstrap();
					registerAndSyncPushToken().catch(() => {});
					subscribeToChatUnread(session.user.id).catch(() => {});
					if (bootstrap?.restaurant?.id) subscribeToUrgentAnnouncements(session.user.id, bootstrap.restaurant.id).catch(() => {});
				} catch (err) {
					// Only an actual 401 means the session itself is
					// invalid/expired - that's the one case where signing
					// out (and deregistering the push token, since that
					// server call needs the still-valid session to
					// authenticate) is correct. Anything else here (a
					// network blip, a 5xx, api.ts's own status-0 "couldn't
					// reach the server" case) is transient - treating those
					// the same as an expired session used to force-sign-out
					// the user on every hiccup (the "randomly bounced to the
					// login screen" symptom), and after the token-cleanup
					// fix above, was *also* silently deleting a perfectly
					// good push token on every one of those hiccups. Leave
					// the session alone here so the UI can just retry;
					// screens already tolerate a temporarily-null bootstrap.
					if (err instanceof ApiError && err.status === 401) {
						console.error('[auth] session invalid, signing out', err);
						await deregisterPushToken().catch(() => {});
						await supabase.auth.signOut().catch(() => {});
						session = null;
						user = null;
						bootstrap = null;
					} else {
						console.error('[auth] bootstrap load failed (non-auth error), keeping session', err);
					}
				}
			}

			supabase.auth.onAuthStateChange((_event, newSession) => {
				session = newSession;
				user = newSession?.user ?? null;
				if (!newSession) {
					bootstrap = null;
					unsubscribeFromChatUnread().catch(() => {});
					unsubscribeFromUrgentAnnouncements().catch(() => {});
				}
			});
		} finally {
			initializing = false;
		}
	},

	async login(identifier: string, password: string) {
		const supabase = await getSupabase();
		const result = await api.post<{ session: Session }>('/api/mobile/auth/login', { identifier, password });
		const { error } = await supabase.auth.setSession(result.session);
		if (error) throw error;

		session = result.session;
		user = result.session.user;

		// Invalidate every other session for this account - single-device
		// push registration (see /api/mobile/push-token) only stops a stale
		// device from getting *notifications*, it's still fully logged in
		// and could otherwise be used (a phone someone forgot to hand back,
		// shared credentials, etc.) to falsely clock in/out as this
		// employee. This actually revokes the other session's tokens
		// server-side - its next request of any kind gets a 401, which
		// init()'s catch block already turns into a clean local sign-out
		// (deregistering that device's push token too).
		await supabase.auth.signOut({ scope: 'others' }).catch((err) => console.error('[auth] signing out other devices failed', err));

		try {
			await loadBootstrap();
		} catch (err) {
			// Auth itself succeeded - don't fail the whole login over a
			// bootstrap hiccup right after. Screens that need it will just
			// render without profile/restaurant data until the next load.
			console.error('[auth] bootstrap load failed after login', err);
		}

		registerAndSyncPushToken().catch(() => {});
		subscribeToChatUnread(result.session.user.id).catch(() => {});
		if (bootstrap?.restaurant?.id) subscribeToUrgentAnnouncements(result.session.user.id, bootstrap.restaurant.id).catch(() => {});
	},

	async logout() {
		const supabase = await getSupabase();
		if (user) await deregisterPushToken().catch(() => {});
		await unsubscribeFromChatUnread();
		await unsubscribeFromUrgentAnnouncements();
		await supabase.auth.signOut();
		session = null;
		user = null;
		bootstrap = null;
	}
};
