import { error } from '@sveltejs/kit';
import type { PageServerLoad } from './$types';

function unwrap<T>(value: T | T[] | null): T | null {
	return Array.isArray(value) ? (value[0] ?? null) : value;
}

export const load: PageServerLoad = async ({ params, locals: { supabase, user }, parent }) => {
	const { profile } = await parent();

	const { data: conversation } = await supabase.from('chat_conversations').select('*').eq('id', params.conversationId).maybeSingle();
	if (!conversation) {
		error(404, "That conversation doesn't exist, or you don't have access to it.");
	}

	if (user) {
		await supabase
			.from('chat_read_receipts')
			.upsert(
				{ conversation_id: params.conversationId, profile_id: user.id, last_read_at: new Date().toISOString() },
				{ onConflict: 'conversation_id,profile_id' }
			);
	}

	const [messagesRes, membersRes] = await Promise.all([
		supabase
			.from('chat_messages')
			.select('*, profiles(full_name, avatar_url)')
			.eq('conversation_id', params.conversationId)
			.order('created_at', { ascending: true })
			.limit(150),
		supabase.from('chat_conversation_members').select('profile_id, profiles(full_name, avatar_url)').eq('conversation_id', params.conversationId)
	]);

	const messages = await Promise.all(
		(messagesRes.data ?? []).map(async (row) => {
			let photoUrl: string | null = null;
			if (row.photo_path) {
				const { data: signed } = await supabase.storage.from('chat-photos').createSignedUrl(row.photo_path, 3600);
				photoUrl = signed?.signedUrl ?? null;
			}
			const sender = unwrap(row.profiles);
			return {
				id: row.id,
				senderId: row.sender_id,
				senderName: sender?.full_name ?? 'Team member',
				senderAvatar: sender?.avatar_url ?? null,
				body: row.body,
				photoPath: row.photo_path,
				photoUrl,
				createdAt: row.created_at
			};
		})
	);

	const members = (membersRes.data ?? []).map((m) => ({
		profileId: m.profile_id,
		name: unwrap(m.profiles)?.full_name ?? 'Team member',
		avatar: unwrap(m.profiles)?.avatar_url ?? null
	}));

	return {
		conversationId: conversation.id,
		conversationType: conversation.type,
		members,
		messages,
		restaurantId: profile?.restaurant_id ?? null,
		myProfileId: user?.id ?? null,
		canDeleteAny: Boolean(profile && ['owner', 'ops_manager', 'manager'].includes(profile.role))
	};
};
