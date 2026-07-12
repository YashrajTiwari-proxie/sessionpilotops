import { fail } from '@sveltejs/kit';
import type { Actions, PageServerLoad } from './$types';
import { loadOwnProfile } from '$lib/server/profile';

const MANAGE_ROLES = ['owner', 'ops_manager', 'manager'];

function unwrap<T>(value: T | T[] | null): T | null {
	return Array.isArray(value) ? (value[0] ?? null) : value;
}

export const load: PageServerLoad = async ({ locals: { supabase, user }, parent }) => {
	const { profile } = await parent();
	const canManage = Boolean(profile && MANAGE_ROLES.includes(profile.role));

	const [announcementsRes, reactionsRes, commentsRes, viewsRes] = await Promise.all([
		supabase
			.from('announcements')
			.select('*, profiles(full_name, avatar_url)')
			.order('pinned', { ascending: false })
			.order('created_at', { ascending: false })
			.limit(100),
		supabase.from('announcement_reactions').select('announcement_id, profile_id'),
		supabase
			.from('announcement_comments')
			.select('*, profiles(full_name, avatar_url)')
			.order('created_at', { ascending: true }),
		supabase.from('announcement_views').select('announcement_id, profile_id, profiles(full_name, avatar_url)')
	]);

	const reactionsByAnnouncement = new Map<string, { count: number; likedByMe: boolean }>();
	for (const r of reactionsRes.data ?? []) {
		const entry = reactionsByAnnouncement.get(r.announcement_id) ?? { count: 0, likedByMe: false };
		entry.count += 1;
		if (r.profile_id === user?.id) entry.likedByMe = true;
		reactionsByAnnouncement.set(r.announcement_id, entry);
	}

	const commentsByAnnouncement = new Map<string, typeof commentsRes.data>();
	for (const c of commentsRes.data ?? []) {
		const list = commentsByAnnouncement.get(c.announcement_id) ?? [];
		list.push(c);
		commentsByAnnouncement.set(c.announcement_id, list as never);
	}

	const viewersByAnnouncement = new Map<string, { name: string; avatar: string | null }[]>();
	const seenByMe = new Set<string>();
	for (const v of viewsRes.data ?? []) {
		const list = viewersByAnnouncement.get(v.announcement_id) ?? [];
		list.push({ name: unwrap(v.profiles)?.full_name ?? 'Team member', avatar: unwrap(v.profiles)?.avatar_url ?? null });
		viewersByAnnouncement.set(v.announcement_id, list);
		if (v.profile_id === user?.id) seenByMe.add(v.announcement_id);
	}

	const announcements = await Promise.all((announcementsRes.data ?? []).map(async (item) => {
		const flatComments = (commentsByAnnouncement.get(item.id) ?? []).map((c) => ({
			id: c.id,
			parentCommentId: c.parent_comment_id,
			body: c.body,
			createdAt: c.created_at,
			authorName: unwrap(c.profiles)?.full_name ?? 'Team member',
			authorAvatar: unwrap(c.profiles)?.avatar_url ?? null,
			isMine: c.profile_id === user?.id
		}));
		const roots = flatComments.filter((c) => !c.parentCommentId);
		const replies = flatComments.filter((c) => c.parentCommentId);
		const comments = roots.map((root) => ({
			...root,
			replies: replies.filter((r) => r.parentCommentId === root.id)
		}));

		let photoUrl: string | null = null;
		if (item.photo_path) {
			const { data: signed } = await supabase.storage.from('announcement-photos').createSignedUrl(item.photo_path, 3600);
			photoUrl = signed?.signedUrl ?? null;
		}

		return {
			id: item.id,
			title: item.title,
			body: item.body,
			pinned: item.pinned,
			urgent: item.urgent,
			photoUrl,
			createdAt: item.created_at,
			authorName: unwrap(item.profiles)?.full_name ?? 'Manager',
			authorAvatar: unwrap(item.profiles)?.avatar_url ?? null,
			likeCount: reactionsByAnnouncement.get(item.id)?.count ?? 0,
			likedByMe: reactionsByAnnouncement.get(item.id)?.likedByMe ?? false,
			comments,
			commentCount: flatComments.length,
			viewers: viewersByAnnouncement.get(item.id) ?? [],
			viewCount: viewersByAnnouncement.get(item.id)?.length ?? 0,
			viewedByMe: seenByMe.has(item.id)
		};
	}));

	return { announcements, canManage, myProfileId: user?.id ?? null };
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

		if (!title) return fail(400, { error: 'Give the announcement a title.' });

		let photoPath: string | null = null;
		if (photo && photo.size > 0) {
			photoPath = `${profile.restaurant_id}/${Date.now()}-${photo.name}`;
			const { error: uploadError } = await supabase.storage.from('announcement-photos').upload(photoPath, photo);
			if (uploadError) return fail(400, { error: uploadError.message });
		}

		const { error: insertError } = await supabase.from('announcements').insert({
			restaurant_id: profile.restaurant_id,
			title,
			body: body || null,
			pinned: pinned || urgent,
			urgent,
			photo_path: photoPath,
			created_by: profile.id
		});
		if (insertError) return fail(400, { error: insertError.message });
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
		if (!user) return fail(401, { error: 'Sign in to react.' });
		const formData = await request.formData();
		const announcementId = String(formData.get('announcementId') ?? '');
		const liked = String(formData.get('liked') ?? '') === 'true';

		if (liked) {
			const { error: deleteError } = await supabase
				.from('announcement_reactions')
				.delete()
				.eq('announcement_id', announcementId)
				.eq('profile_id', user.id);
			if (deleteError) return fail(400, { error: deleteError.message });
		} else {
			const { error: insertError } = await supabase
				.from('announcement_reactions')
				.insert({ announcement_id: announcementId, profile_id: user.id });
			if (insertError) return fail(400, { error: insertError.message });
		}
		return { success: true };
	},

	comment: async ({ request, locals: { supabase, user } }) => {
		if (!user) return fail(401, { error: 'Sign in to comment.' });
		const formData = await request.formData();
		const announcementId = String(formData.get('announcementId') ?? '');
		const parentCommentId = String(formData.get('parentCommentId') ?? '');
		const body = String(formData.get('body') ?? '').trim();

		if (!body) return fail(400, { error: 'Write a comment first.' });

		const { error: insertError } = await supabase.from('announcement_comments').insert({
			announcement_id: announcementId,
			parent_comment_id: parentCommentId || null,
			profile_id: user.id,
			body
		});
		if (insertError) return fail(400, { error: insertError.message });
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
