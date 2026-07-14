import { json } from '@sveltejs/kit';
import type { RequestHandler } from './$types';
import { loadMyChecklistRuns } from '$lib/server/checklists';

export const GET: RequestHandler = async ({ locals: { supabase, user } }) => {
	if (!user) return json({ error: 'Not authenticated' }, { status: 401 });
	const data = await loadMyChecklistRuns(supabase, user);
	return json(data);
};
