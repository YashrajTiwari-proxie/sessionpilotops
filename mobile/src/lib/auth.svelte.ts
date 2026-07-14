import type { Session, User } from '@supabase/supabase-js';
import type { Profile, Restaurant } from '$shared/types';
import { getSupabase } from './mobileSupabase';
import { api } from './api';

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
		const supabase = await getSupabase();
		const { data } = await supabase.auth.getSession();
		session = data.session;
		user = data.session?.user ?? null;

		if (session) {
			await loadBootstrap();
		}
		initializing = false;

		supabase.auth.onAuthStateChange((_event, newSession) => {
			session = newSession;
			user = newSession?.user ?? null;
			if (!newSession) bootstrap = null;
		});
	},

	async login(identifier: string, password: string) {
		const supabase = await getSupabase();
		const result = await api.post<{ session: Session }>('/api/mobile/auth/login', { identifier, password });
		const { error } = await supabase.auth.setSession(result.session);
		if (error) throw error;

		session = result.session;
		user = result.session.user;
		await loadBootstrap();
	},

	async logout() {
		const supabase = await getSupabase();
		await supabase.auth.signOut();
		session = null;
		user = null;
		bootstrap = null;
	}
};
