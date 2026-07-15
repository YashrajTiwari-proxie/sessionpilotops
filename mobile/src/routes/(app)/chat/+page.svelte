<script lang="ts">
	import type { RealtimeChannel } from '@supabase/supabase-js';
	import { getSupabase } from '$lib/mobileSupabase';
	import { auth } from '$lib/auth.svelte';
	import { loadDirectContacts } from '$lib/chatContacts';

	type ConversationRow = { id: string; type: 'team' | 'direct' | 'shift'; branch_id: string | null; shift_date: string | null };
	type ConversationSummary = {
		id: string;
		label: string;
		avatarUrl: string | null;
		isGroup: boolean;
		lastMessage: string | null;
		lastMessageAt: string | null;
		unread: boolean;
	};

	let conversations = $state<ConversationSummary[]>([]);
	let loading = $state(true);
	let hasLoadedOnce = false;

	function initialsOf(name: string) {
		return name.split(' ').map((p) => p[0]).filter(Boolean).slice(0, 2).join('').toUpperCase();
	}

	function formatListTime(iso: string) {
		const d = new Date(iso);
		const now = new Date();
		const isToday = d.toDateString() === now.toDateString();
		if (isToday) return d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
		const yesterday = new Date(now.getTime() - 86400000);
		if (d.toDateString() === yesterday.toDateString()) return 'Yesterday';
		return d.toLocaleDateString([], { month: 'short', day: 'numeric' });
	}

	async function load() {
		// Only the very first fetch should show a loading state - refreshes
		// after that (e.g. a realtime update that fell back to a full reload)
		// must never blank out a list the user is actively looking at.
		if (!hasLoadedOnce) loading = true;
		const supabase = await getSupabase();
		const myId = auth.user?.id;
		const restaurantId = auth.bootstrap?.profile?.restaurant_id;
		if (!myId || !restaurantId) {
			loading = false;
			return;
		}

		const [membershipsRes, directContacts] = await Promise.all([
			supabase
				.from('chat_conversation_members')
				.select('conversation_id, chat_conversations(id, type, branch_id, shift_date)')
				.eq('profile_id', myId),
			loadDirectContacts(supabase, myId, restaurantId)
		]);

		const convos = (membershipsRes.data ?? [])
			.map((m) => (Array.isArray(m.chat_conversations) ? m.chat_conversations[0] : m.chat_conversations))
			.filter((c): c is ConversationRow => Boolean(c));

		const summaries = await Promise.all(
			convos.map(async (c) => {
				let label = 'Team Chat';
				let avatarUrl: string | null = null;
				let isGroup = true;

				if (c.type === 'shift') {
					label = c.shift_date ? `Shift · ${new Date(c.shift_date).toLocaleDateString()}` : 'Shift group';
				} else if (c.type === 'direct') {
					const contact = directContacts.get(c.id);
					label = contact?.full_name ?? 'Direct message';
					avatarUrl = contact?.avatar_url ?? null;
					isGroup = false;
				}

				const { data: lastMsgRows } = await supabase
					.from('chat_messages')
					.select('body, created_at, sender_id')
					.eq('conversation_id', c.id)
					.order('created_at', { ascending: false })
					.limit(1);
				const lastMsg = lastMsgRows?.[0];

				const { data: receipt } = await supabase
					.from('chat_read_receipts')
					.select('last_read_at')
					.eq('conversation_id', c.id)
					.eq('profile_id', myId)
					.maybeSingle();

				const unread = Boolean(lastMsg && lastMsg.sender_id !== myId && (!receipt?.last_read_at || new Date(lastMsg.created_at) > new Date(receipt.last_read_at)));

				return { id: c.id, label, avatarUrl, isGroup, lastMessage: lastMsg?.body ?? null, lastMessageAt: lastMsg?.created_at ?? null, unread };
			})
		);

		summaries.sort((a, b) => new Date(b.lastMessageAt ?? 0).getTime() - new Date(a.lastMessageAt ?? 0).getTime());
		conversations = summaries;
		loading = false;
		hasLoadedOnce = true;
		auth.setHasUnreadChat(summaries.some((s) => s.unread));
	}

	/** Patches the one affected row in place - no network round-trip, no
	 * loading state, no flash. Falls back to a full (still non-blocking)
	 * reload only for the rare case of a conversation we don't know about yet
	 * (e.g. someone just started a new DM with you). */
	function applyIncomingMessage(row: any) {
		const idx = conversations.findIndex((c) => c.id === row.conversation_id);
		if (idx === -1) {
			load();
			return;
		}

		const isMine = row.sender_id === auth.user?.id;
		const next = [...conversations];
		next[idx] = {
			...next[idx],
			lastMessage: row.body ?? (row.photo_path ? '📷 Photo' : next[idx].lastMessage),
			lastMessageAt: row.created_at,
			unread: next[idx].unread || !isMine
		};
		next.sort((a, b) => new Date(b.lastMessageAt ?? 0).getTime() - new Date(a.lastMessageAt ?? 0).getTime());
		conversations = next;
		auth.setHasUnreadChat(next.some((c) => c.unread));
	}

	$effect(() => {
		load();
	});

	// The list only ever fetched once on mount - a message arriving in any
	// conversation while you're sitting on this screen wouldn't move it to the
	// top or clear/set the unread dot until you navigated away and back.
	$effect(() => {
		let channel: RealtimeChannel | undefined;
		let cancelled = false;

		(async () => {
			const supabase = await getSupabase();
			if (cancelled) return;
			channel = supabase
				.channel('chat-list-updates')
				.on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'chat_messages' }, (payload) => applyIncomingMessage(payload.new))
				.subscribe();
		})();

		return () => {
			cancelled = true;
			channel?.unsubscribe();
		};
	});
</script>

<div class="page-header">
	<div>
		<h1 class="page-title">Team Chat</h1>
	</div>
	<a class="btn btn-primary icon-btn" href="/chat/new" aria-label="New chat">
		<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
			<path d="M12 5v14M5 12h14" />
		</svg>
	</a>
</div>

{#if loading}
	<p class="empty-state">Loading…</p>
{:else if conversations.length === 0}
	<p class="empty-state">No conversations yet - tap + to start one.</p>
{:else}
	<div class="card">
		{#each conversations as c (c.id)}
			<a class="list-row conv-row" href={`/chat/${c.id}`}>
				{#if c.avatarUrl}
					<img src={c.avatarUrl} alt="" class="avatar conv-avatar" />
				{:else if c.isGroup}
					<span class="avatar conv-avatar group-avatar">
						<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
							<path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2" /><circle cx="9" cy="7" r="4" /><path d="M23 21v-2a4 4 0 0 0-3-3.87" /><path d="M16 3.13a4 4 0 0 1 0 7.75" />
						</svg>
					</span>
				{:else}
					<span class="avatar conv-avatar">{initialsOf(c.label)}</span>
				{/if}
				<div class="conv-body">
					<p class="row-title conv-label">{c.label}</p>
					{#if c.lastMessage}<p class="row-meta conv-preview">{c.lastMessage}</p>{/if}
				</div>
				<div class="conv-meta">
					{#if c.lastMessageAt}<span class="conv-time">{formatListTime(c.lastMessageAt)}</span>{/if}
					{#if c.unread}<span class="dot"></span>{/if}
				</div>
			</a>
		{/each}
	</div>
{/if}

<style>
	.conv-row {
		text-decoration: none;
		color: inherit;
		gap: 12px;
	}
	.conv-avatar {
		width: 44px;
		height: 44px;
		font-size: 15px;
		flex: 0 0 auto;
		object-fit: cover;
	}
	.group-avatar {
		background: var(--muted-2);
	}
	.conv-body {
		flex: 1;
		min-width: 0;
	}
	.conv-label {
		margin-bottom: 2px;
	}
	.conv-preview {
		overflow: hidden;
		text-overflow: ellipsis;
		white-space: nowrap;
	}
	.conv-meta {
		display: flex;
		flex-direction: column;
		align-items: flex-end;
		gap: 6px;
		flex: 0 0 auto;
	}
	.conv-time {
		font-size: 11px;
		color: var(--muted-2);
	}
	.dot {
		width: 9px;
		height: 9px;
		border-radius: 50%;
		background: var(--primary);
		align-self: flex-end;
	}
</style>
