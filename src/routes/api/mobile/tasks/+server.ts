import { json } from '@sveltejs/kit';
import type { RequestHandler } from './$types';
import { loadMyTasks, updateTaskStatus } from '$lib/server/tasks';

export const GET: RequestHandler = async ({ locals: { supabase, user } }) => {
	if (!user) return json({ error: 'Not authenticated' }, { status: 401 });
	const data = await loadMyTasks(supabase, user);
	return json(data);
};

export const POST: RequestHandler = async ({ request, locals: { supabase, user } }) => {
	if (!user) return json({ error: 'Not authenticated' }, { status: 401 });

	const body = await request.json().catch(() => ({}) as Record<string, unknown>);
	const result = await updateTaskStatus(supabase, String(body?.id ?? ''), String(body?.status ?? ''));

	if ('error' in result) return json({ error: result.error }, { status: result.status });
	return json({ success: true });
};
