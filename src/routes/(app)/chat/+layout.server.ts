import type { LayoutServerLoad } from './$types';

function unwrap<T>(value: T | T[] | null): T | null {
	return Array.isArray(value) ? (value[0] ?? null) : value;
}

export const load: LayoutServerLoad = async ({ locals: { supabase, user }, parent }) => {
	const { profile } = await parent();
	if (!profile?.restaurant_id || !user) {
		return { conversations: [], teammates: [], branches: [], myProfileId: null, restaurantId: null };
	}

	const [convRes, teammatesRes, branchesRes] = await Promise.all([
		supabase.from('chat_conversations').select('*'),
		supabase.from('profiles').select('id, full_name, avatar_url').neq('id', user.id).eq('restaurant_id', profile.restaurant_id).order('full_name'),
		supabase.from('branches').select('id, name').eq('restaurant_id', profile.restaurant_id).order('name')
	]);

	const conversations = convRes.data ?? [];
	const convIds = conversations.map((c) => c.id);

	const [membersRes, lastMsgRes, receiptsRes] = await Promise.all([
		convIds.length
			? supabase.from('chat_conversation_members').select('conversation_id, profile_id, profiles(full_name, avatar_url)').in('conversation_id', convIds)
			: Promise.resolve({ data: [] as { conversation_id: string; profile_id: string; profiles: unknown }[] }),
		convIds.length
			? supabase
					.from('chat_messages')
					.select('conversation_id, sender_id, body, photo_path, created_at')
					.in('conversation_id', convIds)
					.order('created_at', { ascending: false })
			: Promise.resolve({
					data: [] as { conversation_id: string; sender_id: string; body: string | null; photo_path: string | null; created_at: string }[]
				}),
		convIds.length
			? supabase.from('chat_read_receipts').select('conversation_id, last_read_at').eq('profile_id', user.id)
			: Promise.resolve({ data: [] as { conversation_id: string; last_read_at: string }[] })
	]);

	const membersByConv = new Map<string, { profileId: string; name: string; avatar: string | null }[]>();
	for (const m of membersRes.data ?? []) {
		const list = membersByConv.get(m.conversation_id) ?? [];
		const p = unwrap(m.profiles as { full_name: string; avatar_url: string | null } | null);
		list.push({ profileId: m.profile_id, name: p?.full_name ?? 'Team member', avatar: p?.avatar_url ?? null });
		membersByConv.set(m.conversation_id, list);
	}

	const lastMsgByConv = new Map<string, { preview: string; at: string; senderId: string }>();
	for (const row of lastMsgRes.data ?? []) {
		if (!lastMsgByConv.has(row.conversation_id)) {
			lastMsgByConv.set(row.conversation_id, { preview: row.body ?? (row.photo_path ? '📷 Photo' : ''), at: row.created_at, senderId: row.sender_id });
		}
	}

	const lastReadByConv = new Map((receiptsRes.data ?? []).map((r) => [r.conversation_id, r.last_read_at]));

	const branchNameById = new Map((branchesRes.data ?? []).map((b) => [b.id, b.name]));

	const conversationSummaries = conversations.map((c) => {
		let title = 'Team Chat';
		let avatar: string | null = null;
		let subtitle = '';
		let otherProfileId: string | null = null;
		if (c.type === 'direct') {
			const others = (membersByConv.get(c.id) ?? []).filter((m) => m.profileId !== user.id);
			title = others[0]?.name ?? 'Direct message';
			avatar = others[0]?.avatar ?? null;
			otherProfileId = others[0]?.profileId ?? null;
		} else if (c.type === 'shift') {
			const branchName = branchNameById.get(c.branch_id ?? '') ?? 'Branch';
			const dateLabel = c.shift_date
				? new Date(`${c.shift_date}T00:00:00`).toLocaleDateString(undefined, { weekday: 'short', month: 'short', day: 'numeric' })
				: '';
			title = `${branchName} · ${dateLabel}`;
			const count = (membersByConv.get(c.id) ?? []).length;
			subtitle = `${count} ${count === 1 ? 'person' : 'people'} on shift`;
		}
		const last = lastMsgByConv.get(c.id);
		const lastReadAt = lastReadByConv.get(c.id);
		const unread = Boolean(
			last && last.senderId !== user.id && (!lastReadAt || new Date(last.at) > new Date(lastReadAt))
		);

		return {
			id: c.id,
			type: c.type as 'team' | 'direct' | 'shift',
			title,
			avatar,
			subtitle,
			otherProfileId,
			lastPreview: last?.preview ?? '',
			lastAt: last?.at ?? c.created_at,
			unread
		};
	});

	conversationSummaries.sort((a, b) => {
		if (a.type === 'team') return -1;
		if (b.type === 'team') return 1;
		return new Date(b.lastAt).getTime() - new Date(a.lastAt).getTime();
	});

	return {
		conversations: conversationSummaries,
		teammates: teammatesRes.data ?? [],
		branches: branchesRes.data ?? [],
		myProfileId: user.id,
		restaurantId: profile.restaurant_id
	};
};
