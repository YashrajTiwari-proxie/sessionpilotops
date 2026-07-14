import { json } from '@sveltejs/kit';
import type { RequestHandler } from './$types';
import { loadMyCourses } from '$lib/server/training';

export const GET: RequestHandler = async ({ locals: { supabase, user } }) => {
	if (!user) return json({ error: 'Not authenticated' }, { status: 401 });
	const data = await loadMyCourses(supabase, user);
	return json(data);
};
