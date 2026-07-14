import { json } from '@sveltejs/kit';
import type { RequestHandler } from './$types';
import { loadMyShifts, clockIn, clockOut, requestShift, withdrawRequest } from '$lib/server/myShifts';

export const GET: RequestHandler = async ({ url, locals: { supabase, user } }) => {
	if (!user) return json({ error: 'Not authenticated' }, { status: 401 });

	const { data: profile } = await supabase.from('profiles').select('branch_id').eq('id', user.id).single();
	const data = await loadMyShifts(supabase, user, profile, {
		selectedDate: url.searchParams.get('date'),
		monthAnchor: url.searchParams.get('month')
	});
	return json(data);
};

export const POST: RequestHandler = async ({ request, locals: { supabase, user } }) => {
	if (!user) return json({ error: 'Not authenticated' }, { status: 401 });

	const body = await request.json().catch(() => ({}) as Record<string, unknown>);
	const action = body?.action;

	let result;
	switch (action) {
		case 'clockIn':
			result = await clockIn(supabase, user);
			break;
		case 'clockOut':
			result = await clockOut(supabase, user, String(body?.id ?? ''));
			break;
		case 'requestShift':
			result = await requestShift(supabase, user, String(body?.requirementId ?? ''));
			break;
		case 'withdrawRequest':
			result = await withdrawRequest(supabase, user, String(body?.id ?? ''));
			break;
		default:
			return json({ error: 'Unknown action' }, { status: 400 });
	}

	if ('error' in result) return json({ error: result.error }, { status: result.status });
	return json({ success: true });
};
