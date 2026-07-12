import { fail, redirect } from '@sveltejs/kit';
import type { Actions, PageServerLoad } from './$types';
import { getSupabaseAdmin } from '$lib/server/supabaseAdmin';
import { generateTempPassword } from '$lib/server/password';

export const load: PageServerLoad = async ({ locals }) => {
	if (locals.session) {
		redirect(303, '/dashboard');
	}
	return {};
};

export const actions: Actions = {
	// Creates the restaurant + owner account directly with a generated
	// password - no confirmation email. Nothing in this app relies on
	// outgoing email, so the account is active immediately and the
	// one-time password is shown on screen instead of being emailed.
	default: async ({ request }) => {
		const formData = await request.formData();
		const restaurantName = String(formData.get('restaurantName') ?? '').trim();
		const fullName = String(formData.get('fullName') ?? '').trim();
		const email = String(formData.get('email') ?? '').trim();

		if (!restaurantName || !fullName || !email) {
			return fail(400, { error: 'All fields are required.', restaurantName, fullName, email });
		}

		const tempPassword = generateTempPassword();
		const { error: createError } = await getSupabaseAdmin().auth.admin.createUser({
			email,
			password: tempPassword,
			email_confirm: true,
			user_metadata: {
				signup_type: 'owner',
				restaurant_name: restaurantName,
				full_name: fullName
			}
		});

		if (createError) {
			return fail(400, { error: createError.message, restaurantName, fullName, email });
		}

		return { success: true, tempPassword };
	}
};
