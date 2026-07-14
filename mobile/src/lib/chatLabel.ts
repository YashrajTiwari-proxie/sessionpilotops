import type { SupabaseClient } from '@supabase/supabase-js';

type ConversationRow = { id: string; type: 'team' | 'direct' | 'shift'; shift_date?: string | null };

/** Shared by the chat list and the conversation thread header - a direct message's "label" is the other person's name, not a generic "Team Chat". */
export async function conversationLabel(supabase: SupabaseClient, conversation: ConversationRow, myId: string): Promise<string> {
	if (conversation.type === 'shift') {
		return conversation.shift_date ? `Shift · ${new Date(conversation.shift_date).toLocaleDateString()}` : 'Shift group';
	}

	if (conversation.type === 'direct') {
		const { data: others } = await supabase
			.from('chat_conversation_members')
			.select('profiles(full_name)')
			.eq('conversation_id', conversation.id)
			.neq('profile_id', myId);
		const other = others?.[0]?.profiles as { full_name: string } | { full_name: string }[] | undefined;
		const otherProfile = Array.isArray(other) ? other[0] : other;
		return otherProfile?.full_name ?? 'Direct message';
	}

	return 'Team Chat';
}
