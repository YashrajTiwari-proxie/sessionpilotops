import type { SupabaseClient } from '@supabase/supabase-js';

export type DirectContact = { id: string; full_name: string; avatar_url: string | null };

/** For every 1:1 conversation the caller is in, who's on the other end - keyed by conversation id. Shared by the chat list (to show avatars/names) and the "start a chat" picker (to exclude people already in an ongoing conversation). */
export async function loadDirectContacts(supabase: SupabaseClient, myId: string, restaurantId: string): Promise<Map<string, DirectContact>> {
	const { data: directConvos } = await supabase.from('chat_conversations').select('id').eq('restaurant_id', restaurantId).eq('type', 'direct');
	const convIds = (directConvos ?? []).map((c) => c.id);

	const byConv = new Map<string, DirectContact>();
	if (!convIds.length) return byConv;

	const { data: members } = await supabase
		.from('chat_conversation_members')
		.select('conversation_id, profiles(id, full_name, avatar_url)')
		.in('conversation_id', convIds)
		.neq('profile_id', myId);

	for (const m of members ?? []) {
		const p = (Array.isArray(m.profiles) ? m.profiles[0] : m.profiles) as DirectContact | null;
		if (p) byConv.set(m.conversation_id, p);
	}
	return byConv;
}

/** Reuses an existing 1:1 conversation with this person if one exists, otherwise creates one. Returns the conversation id either way. */
export async function startOrOpenDirectMessage(supabase: SupabaseClient, myId: string, restaurantId: string, otherId: string): Promise<string> {
	const { data: directConvos } = await supabase.from('chat_conversations').select('id').eq('restaurant_id', restaurantId).eq('type', 'direct');
	const convIds = (directConvos ?? []).map((c) => c.id);

	if (convIds.length) {
		const { data: members } = await supabase.from('chat_conversation_members').select('conversation_id, profile_id').in('conversation_id', convIds);
		const byConv = new Map<string, Set<string>>();
		for (const m of members ?? []) {
			const set = byConv.get(m.conversation_id) ?? new Set<string>();
			set.add(m.profile_id);
			byConv.set(m.conversation_id, set);
		}
		for (const [convId, memberSet] of byConv) {
			if (memberSet.size === 2 && memberSet.has(myId) && memberSet.has(otherId)) {
				return convId;
			}
		}
	}

	// Generate the id ourselves and skip .select(): asking Postgres to return
	// the new row re-runs the SELECT policy against it, which can't see this
	// same in-progress INSERT's row yet.
	const conversationId = crypto.randomUUID();
	const { error: createError } = await supabase
		.from('chat_conversations')
		.insert({ id: conversationId, restaurant_id: restaurantId, type: 'direct', created_by: myId });
	if (createError) throw createError;

	const { error: selfError } = await supabase.from('chat_conversation_members').insert({ conversation_id: conversationId, profile_id: myId });
	if (selfError) throw selfError;

	const { error: memberError } = await supabase.from('chat_conversation_members').insert({ conversation_id: conversationId, profile_id: otherId });
	if (memberError) throw memberError;

	return conversationId;
}
