import { createClient } from '@supabase/supabase-js';
import type { Session } from '@supabase/supabase-js';
import { PUBLIC_SUPABASE_ANON_KEY, PUBLIC_SUPABASE_URL } from '$env/static/public';
import { getSupabaseAdmin } from './supabaseAdmin';

export type IdentifierSignInResult = { session: Session } | { error: string };

function freshAnonClient() {
	return createClient(PUBLIC_SUPABASE_URL, PUBLIC_SUPABASE_ANON_KEY, {
		auth: { persistSession: false, autoRefreshToken: false }
	});
}

/**
 * Resolves an email-or-employee-code + password into a Supabase session,
 * for clients that can't rely on a cookie-based session (the mobile app).
 * Employee codes are only unique per restaurant, so there can be more than
 * one candidate profile - tries each until the password matches one.
 */
export async function signInWithIdentifier(identifier: string, password: string): Promise<IdentifierSignInResult> {
	if (!identifier.includes('@')) {
		const admin = getSupabaseAdmin();
		const { data: candidates } = await admin.from('profiles').select('id').ilike('employee_code', identifier);

		for (const candidate of candidates ?? []) {
			const { data: authUser } = await admin.auth.admin.getUserById(candidate.id);
			const candidateEmail = authUser?.user?.email;
			if (!candidateEmail) continue;

			const { data, error } = await freshAnonClient().auth.signInWithPassword({ email: candidateEmail, password });
			if (!error && data.session) {
				return { session: data.session };
			}
		}

		return { error: 'Invalid login credentials' };
	}

	const { data, error } = await freshAnonClient().auth.signInWithPassword({ email: identifier, password });
	if (error || !data.session) {
		return { error: error?.message ?? 'Invalid login credentials' };
	}
	return { session: data.session };
}
