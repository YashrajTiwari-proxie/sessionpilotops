import { fail, redirect } from '@sveltejs/kit';
import type { Actions, PageServerLoad } from './$types';
import { getSupabaseAdmin } from '$lib/server/supabaseAdmin';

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
		// it belongs to before attempting the real sign-in. Employee codes
		// are only unique per restaurant, not globally, so there can be more
		// than one candidate; try each until the password matches one.
		if (!identifier.includes('@')) {
			const admin = getSupabaseAdmin();
			const { data: candidates } = await admin.from('profiles').select('id').ilike('employee_code', identifier);

			for (const candidate of candidates ?? []) {
				const { data: authUser } = await admin.auth.admin.getUserById(candidate.id);
				const candidateEmail = authUser?.user?.email;
				if (!candidateEmail) continue;

				const { error: signInError } = await locals.supabase.auth.signInWithPassword({ email: candidateEmail, password });
				if (!signInError) {
					redirect(303, '/');
				}
			}

			return fail(400, { error: 'Invalid login credentials', email: identifier });
		}

		const { error } = await locals.supabase.auth.signInWithPassword({ email: identifier, password });
		if (error) {
			return fail(400, { error: error.message, email: identifier });
		}

		redirect(303, '/');
	}
};
