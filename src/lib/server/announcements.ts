import type { SupabaseClient, User } from '@supabase/supabase-js';
import { notifyAnnouncementPush } from './push';

const MANAGE_ROLES = ['owner', 'ops_manager', 'manager'];

type RestaurantProfile = { restaurant_id?: string | null; role?: string } | null;

function unwrap<T>(value: T | T[] | null): T | null {
	return Array.isArray(value) ? (value[0] ?? null) : value;
}

export async function loadAnnouncements(supabase: SupabaseClient, user: User | null, profile: RestaurantProfile) {
	const canManage = Boolean(profile && MANAGE_ROLES.includes(profile.role ?? ''));

	const [announcementsRes, reactionsRes, commentsRes, viewsRes] = await Promise.all([
		supabase
			.from('announcements')
			.select('*, profiles(full_name, avatar_url)')
			.order('pinned', { ascending: false })
			.order('created_at', { ascending: false })
			.limit(100),
		supabase.from('announcement_reactions').select('announcement_id, profile_id'),
		supabase.from('announcement_comments').select('*, profiles(full_name, avatar_url)').order('created_at', { ascending: true }),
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

	const announcements = await Promise.all(
		(announcementsRes.data ?? []).map(async (item) => {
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
		})
	);

	return { announcements, canManage, myProfileId: user?.id ?? null };
}

export type AnnouncementActionResult = { success: true } | { error: string; status: number };

export async function createAnnouncement(
	supabase: SupabaseClient,
	user: User | null,
	profile: RestaurantProfile,
	params: { title: string; body: string; pinned: boolean; urgent: boolean; photoPath: string | null }
): Promise<AnnouncementActionResult> {
	if (!user || !profile?.restaurant_id || !MANAGE_ROLES.includes(profile.role ?? '')) {
		return { error: 'Only managers can post announcements.', status: 403 };
	}
	if (!params.title.trim()) return { error: 'Give the announcement a title.', status: 400 };

	const { data: inserted, error: insertError } = await supabase
		.from('announcements')
		.insert({
			restaurant_id: profile.restaurant_id,
			title: params.title.trim(),
			body: params.body.trim() || null,
			pinned: params.pinned || params.urgent,
			urgent: params.urgent,
			photo_path: params.photoPath,
			created_by: user.id
		})
		.select('id, restaurant_id, title, body, urgent, created_by')
		.single();
	if (insertError) return { error: insertError.message, status: 400 };

	if (inserted) {
		notifyAnnouncementPush(inserted).catch((err) => console.error('[push] announcement notify failed', err));
	}

	return { success: true };
}

export async function toggleAnnouncementLike(supabase: SupabaseClient, user: User | null, announcementId: string, liked: boolean): Promise<AnnouncementActionResult> {
	if (!user) return { error: 'Sign in to react.', status: 401 };

	if (liked) {
		const { error: deleteError } = await supabase.from('announcement_reactions').delete().eq('announcement_id', announcementId).eq('profile_id', user.id);
		if (deleteError) return { error: deleteError.message, status: 400 };
	} else {
		const { error: insertError } = await supabase.from('announcement_reactions').insert({ announcement_id: announcementId, profile_id: user.id });
		if (insertError) return { error: insertError.message, status: 400 };
	}
	return { success: true };
}

export async function addAnnouncementComment(
	supabase: SupabaseClient,
	user: User | null,
	params: { announcementId: string; parentCommentId: string | null; body: string }
): Promise<AnnouncementActionResult> {
	if (!user) return { error: 'Sign in to comment.', status: 401 };
	if (!params.body.trim()) return { error: 'Write a comment first.', status: 400 };

	const { error: insertError } = await supabase.from('announcement_comments').insert({
		announcement_id: params.announcementId,
		parent_comment_id: params.parentCommentId || null,
		profile_id: user.id,
		body: params.body.trim()
	});
	if (insertError) return { error: insertError.message, status: 400 };
	return { success: true };
}
