import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import { PUBLIC_SUPABASE_URL } from '$env/static/public';
import { SUPABASE_SERVICE_ROLE_KEY } from '$env/static/private';

let client: SupabaseClient | null = null;

/**
 * Service-role client. Bypasses RLS - only call from server-only files
 * (+page.server.ts, +server.ts, hooks.server.ts). Never expose to the client bundle.
 *
 * Lazily constructed so importing this module doesn't crash the build/boot
 * when env vars aren't set yet - it only throws once actually invoked.
 */
export function getSupabaseAdmin(): SupabaseClient {
	if (!PUBLIC_SUPABASE_URL || !SUPABASE_SERVICE_ROLE_KEY) {
		throw new Error('Supabase environment variables are not set. Add them to your .env file.');
	}
	if (!client) {
		client = createClient(PUBLIC_SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, {
			auth: { autoRefreshToken: false, persistSession: false }
		});
	}
	return client;
}
