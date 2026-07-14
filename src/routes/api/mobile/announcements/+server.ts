import { json } from '@sveltejs/kit';
import type { RequestHandler } from './$types';
import { loadAnnouncements, createAnnouncement, toggleAnnouncementLike, addAnnouncementComment } from '$lib/server/announcements';

export const GET: RequestHandler = async ({ locals: { supabase, user } }) => {
	if (!user) return json({ error: 'Not authenticated' }, { status: 401 });

	const { data: profile } = await supabase.from('profiles').select('restaurant_id, role').eq('id', user.id).single();
	const data = await loadAnnouncements(supabase, user, profile);
	return json(data);
};

// Photos are uploaded by the client straight to Supabase Storage before
// calling this with the resulting path, same as incidents/checklists.
export const POST: RequestHandler = async ({ request, locals: { supabase, user } }) => {
	if (!user) return json({ error: 'Not authenticated' }, { status: 401 });

	const body = await request.json().catch(() => ({}) as Record<string, unknown>);
	const action = body?.action;

	let result;
	switch (action) {
		case 'create': {
			const { data: profile } = await supabase.from('profiles').select('restaurant_id, role').eq('id', user.id).single();
			result = await createAnnouncement(supabase, user, profile, {
				title: String(body?.title ?? ''),
				body: String(body?.body ?? ''),
				pinned: Boolean(body?.pinned),
				urgent: Boolean(body?.urgent),
				photoPath: typeof body?.photoPath === 'string' ? body.photoPath : null
			});
			break;
		}
		case 'toggleLike':
			result = await toggleAnnouncementLike(supabase, user, String(body?.announcementId ?? ''), Boolean(body?.liked));
			break;
		case 'comment':
			result = await addAnnouncementComment(supabase, user, {
				announcementId: String(body?.announcementId ?? ''),
				parentCommentId: typeof body?.parentCommentId === 'string' ? body.parentCommentId : null,
				body: String(body?.body ?? '')
			});
			break;
		default:
			return json({ error: 'Unknown action' }, { status: 400 });
	}

	if ('error' in result) return json({ error: result.error }, { status: result.status });
	return json({ success: true });
};
