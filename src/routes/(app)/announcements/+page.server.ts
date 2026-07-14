import { fail } from '@sveltejs/kit';
import type { Actions, PageServerLoad } from './$types';
import { loadOwnProfile } from '$lib/server/profile';
import { loadAnnouncements, createAnnouncement, toggleAnnouncementLike, addAnnouncementComment } from '$lib/server/announcements';

const MANAGE_ROLES = ['owner', 'ops_manager', 'manager'];

export const load: PageServerLoad = async ({ locals: { supabase, user }, parent }) => {
	const { profile } = await parent();
	return loadAnnouncements(supabase, user, profile);
};

export const actions: Actions = {
	create: async ({ request, locals: { supabase, user } }) => {
		const profile = await loadOwnProfile(supabase, user);
		if (!profile?.restaurant_id || !MANAGE_ROLES.includes(profile.role)) {
			return fail(403, { error: 'Only managers can post announcements.' });
		}

		const formData = await request.formData();
		const title = String(formData.get('title') ?? '').trim();
		const body = String(formData.get('body') ?? '').trim();
		const pinned = formData.get('pinned') === 'on';
		const urgent = formData.get('urgent') === 'on';
		const photo = formData.get('photo') as File | null;

		let photoPath: string | null = null;
		if (photo && photo.size > 0) {
			photoPath = `${profile.restaurant_id}/${Date.now()}-${photo.name}`;
			const { error: uploadError } = await supabase.storage.from('announcement-photos').upload(photoPath, photo);
			if (uploadError) return fail(400, { error: uploadError.message });
		}

		const result = await createAnnouncement(supabase, user, profile, { title, body, pinned, urgent, photoPath });
		if ('error' in result) return fail(result.status, { error: result.error });
		return { success: true };
	},

	togglePin: async ({ request, locals: { supabase } }) => {
		const formData = await request.formData();
		const id = String(formData.get('id') ?? '');
		const pinned = String(formData.get('pinned') ?? '') === 'true';

		const { error: updateError } = await supabase.from('announcements').update({ pinned: !pinned }).eq('id', id);
		if (updateError) return fail(400, { error: updateError.message });
		return { success: true };
	},

	remove: async ({ request, locals: { supabase } }) => {
		const formData = await request.formData();
		const id = String(formData.get('id') ?? '');

		const { error: deleteError } = await supabase.from('announcements').delete().eq('id', id);
		if (deleteError) return fail(400, { error: deleteError.message });
		return { success: true };
	},

	toggleLike: async ({ request, locals: { supabase, user } }) => {
		const formData = await request.formData();
		const announcementId = String(formData.get('announcementId') ?? '');
		const liked = String(formData.get('liked') ?? '') === 'true';

		const result = await toggleAnnouncementLike(supabase, user, announcementId, liked);
		if ('error' in result) return fail(result.status, { error: result.error });
		return { success: true };
	},

	comment: async ({ request, locals: { supabase, user } }) => {
		const formData = await request.formData();
		const announcementId = String(formData.get('announcementId') ?? '');
		const parentCommentId = String(formData.get('parentCommentId') ?? '');
		const body = String(formData.get('body') ?? '');

		const result = await addAnnouncementComment(supabase, user, { announcementId, parentCommentId: parentCommentId || null, body });
		if ('error' in result) return fail(result.status, { error: result.error });
		return { success: true };
	},

	deleteComment: async ({ request, locals: { supabase } }) => {
		const formData = await request.formData();
		const id = String(formData.get('id') ?? '');

		const { error: deleteError } = await supabase.from('announcement_comments').delete().eq('id', id);
		if (deleteError) return fail(400, { error: deleteError.message });
		return { success: true };
	}
};
