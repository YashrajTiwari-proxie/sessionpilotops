import { redirect } from '@sveltejs/kit';
import type { PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ parent }) => {
	const { profile } = await parent();
	redirect(303, profile?.is_super_admin ? '/admin' : '/dashboard');
};
