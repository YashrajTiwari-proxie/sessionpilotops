import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import { Store } from '@tauri-apps/plugin-store';
import { PUBLIC_SUPABASE_ANON_KEY, PUBLIC_SUPABASE_URL } from '$env/static/public';

let clientPromise: Promise<SupabaseClient> | null = null;

// Tauri's plugin-store persists to a file in the app's data directory
// (encrypted at rest by the OS on both iOS and Android) - the mobile
// equivalent of the cookie jar @supabase/ssr uses on the web.
async function createTauriStorage() {
	const store = await Store.load('auth.json');
	return {
		getItem: async (key: string) => (await store.get<string>(key)) ?? null,
		setItem: async (key: string, value: string) => {
			await store.set(key, value);
			await store.save();
		},
		removeItem: async (key: string) => {
			await store.delete(key);
			await store.save();
		}
	};
}

/** Lazily-initialized singleton - Store.load() is async, so this can't be a plain module-level client like the web app's $lib/supabaseClient. */
export function getSupabase(): Promise<SupabaseClient> {
	if (!clientPromise) {
		clientPromise = createTauriStorage().then((storage) =>
			createClient(PUBLIC_SUPABASE_URL, PUBLIC_SUPABASE_ANON_KEY, {
				auth: {
					storage,
					persistSession: true,
					autoRefreshToken: true,
					detectSessionInUrl: false
				}
			})
		);
	}
	return clientPromise;
}
