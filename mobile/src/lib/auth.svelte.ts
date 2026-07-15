import type { Session, User } from '@supabase/supabase-js';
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
				if (!newSession) bootstrap = null;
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
	},

	async logout() {
		const supabase = await getSupabase();
		if (user) await deregisterPushToken(user.id).catch(() => {});
		await supabase.auth.signOut();
		session = null;
		user = null;
		bootstrap = null;
	}
};
