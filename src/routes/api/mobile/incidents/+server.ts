import { json } from '@sveltejs/kit';
import type { RequestHandler } from './$types';
import { reportIncident } from '$lib/server/incidents';

// Report-only on mobile - the full incident list/triage view is a
// manager/supervisor tool that stays web-only. Any photo is uploaded by the
// client straight to Supabase Storage (same RLS as this bearer-scoped
// client would apply) before calling this with the resulting path, rather
// than proxying file bytes through this JSON endpoint.
export const POST: RequestHandler = async ({ request, locals: { supabase, user } }) => {
	if (!user) return json({ error: 'Not authenticated' }, { status: 401 });

	const { data: profile } = await supabase.from('profiles').select('restaurant_id, branch_id').eq('id', user.id).single();

	const body = await request.json().catch(() => ({}) as Record<string, unknown>);
	const result = await reportIncident(supabase, user, profile, {
		type: String(body?.type ?? 'incident'),
		severity: String(body?.severity ?? 'medium'),
		branchId: String(body?.branchId ?? profile?.branch_id ?? ''),
		description: String(body?.description ?? ''),
		photoPath: typeof body?.photoPath === 'string' ? body.photoPath : null
	});

	if ('error' in result) return json({ error: result.error }, { status: result.status });
	return json({ success: true });
};
