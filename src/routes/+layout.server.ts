import type { LayoutServerLoad } from './$types';

export const load: LayoutServerLoad = async ({ locals: { supabase, session, user } }) => {
	if (!user) {
		return { session, user, profile: null };
	}

	const { data: profile } = await supabase.from('profiles').select('*').eq('id', user.id).single();

	return { session, user, profile };
};
