import type { PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ locals: { supabase }, url }) => {
	const showArchived = url.searchParams.get('view') === 'archived';
	let query = supabase.from('restaurants').select('*').order('created_at', { ascending: false });
	query = showArchived ? query.not('archived_at', 'is', null) : query.is('archived_at', null);

	const { data } = await query;

	return { restaurants: data ?? [], showArchived };
};
