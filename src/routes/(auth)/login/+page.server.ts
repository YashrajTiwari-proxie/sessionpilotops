import { fail, redirect } from '@sveltejs/kit';
import type { Actions, PageServerLoad } from './$types';
import { signInWithIdentifier } from '$lib/server/mobileAuth';

export const load: PageServerLoad = async ({ locals }) => {
	if (locals.session) {
		redirect(303, '/dashboard');
	}
	return {};
};

export const actions: Actions = {
	default: async ({ request, locals }) => {
		const formData = await request.formData();
		const identifier = String(formData.get('email') ?? '').trim();
		const password = String(formData.get('password') ?? '');

		if (!identifier || !password) {
			return fail(400, { error: 'Enter your email or employee ID and password.', email: identifier });
		}

		// Owners/managers still sign in with a real email. Employees have no
		// email at all - they sign in with the employee ID shown when their
		// account was created, so resolve that back to the internal account
		// it belongs to before attempting the real sign-in.
		const result = await signInWithIdentifier(identifier, password);
		if ('error' in result) {
			return fail(400, { error: result.error, email: identifier });
		}

		// Hands the resolved session to the cookie-writing client so it gets
		// persisted the same way a direct signInWithPassword call would.
		const { error: setSessionError } = await locals.supabase.auth.setSession(result.session);
		if (setSessionError) {
			return fail(400, { error: setSessionError.message, email: identifier });
		}

		redirect(303, '/');
	}
};
