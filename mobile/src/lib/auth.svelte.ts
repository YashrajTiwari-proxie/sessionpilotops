import type { RealtimeChannel, Session, User } from '@supabase/supabase-js';
import type { Profile, Restaurant } from '$shared/types';
import { getSupabase } from './mobileSupabase';
import { api } from './api';
import { registerAndSyncPushToken, deregisterPushToken } from './push';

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
					registerAndSyncPushToken(session.user.id).catch(() => {});
					subscribeToChatUnread(session.user.id).catch(() => {});
				} catch (err) {
					// A failure here (expired/invalid persisted session, a
					// transient network error, etc.) must never leave the app
					// stuck on the boot screen forever with no way to recover -
					// fall back to a signed-out state so the user lands on the
					// login screen instead of an infinite "Loading...".
					console.error('[auth] bootstrap load failed, signing out', err);
					await supabase.auth.signOut().catch(() => {});
					session = null;
					user = null;
					bootstrap = null;
				}
			}

			supabase.auth.onAuthStateChange((_event, newSession) => {
				session = newSession;
				user = newSession?.user ?? null;
				if (!newSession) {
					bootstrap = null;
					unsubscribeFromChatUnread().catch(() => {});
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

		try {
			await loadBootstrap();
		} catch (err) {
			// Auth itself succeeded - don't fail the whole login over a
			// bootstrap hiccup right after. Screens that need it will just
			// render without profile/restaurant data until the next load.
			console.error('[auth] bootstrap load failed after login', err);
		}

		registerAndSyncPushToken(result.session.user.id).catch(() => {});
		subscribeToChatUnread(result.session.user.id).catch(() => {});
	},

	async logout() {
		const supabase = await getSupabase();
		if (user) await deregisterPushToken(user.id).catch(() => {});
		await unsubscribeFromChatUnread();
		await supabase.auth.signOut();
		session = null;
		user = null;
		bootstrap = null;
	}
};
