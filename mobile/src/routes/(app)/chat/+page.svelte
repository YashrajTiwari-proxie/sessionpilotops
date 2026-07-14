<script lang="ts">
	import { getSupabase } from '$lib/mobileSupabase';
	import { auth } from '$lib/auth.svelte';

	type ConversationRow = { id: string; type: 'team' | 'direct' | 'shift'; branch_id: string | null; shift_date: string | null };
	type ConversationSummary = { id: string; label: string; lastMessage: string | null; lastMessageAt: string | null; unread: boolean };

	let conversations = $state<ConversationSummary[]>([]);
	let loading = $state(true);

	async function load() {
		loading = true;
		const supabase = await getSupabase();
		const myId = auth.user?.id;
		if (!myId) {
			loading = false;
			return;
		}

		const { data: memberships } = await supabase
			.from('chat_conversation_members')
			.select('conversation_id, chat_conversations(id, type, branch_id, shift_date)')
			.eq('profile_id', myId);

		const convos = (memberships ?? [])
			.map((m) => (Array.isArray(m.chat_conversations) ? m.chat_conversations[0] : m.chat_conversations))
			.filter((c): c is ConversationRow => Boolean(c));

		const summaries = await Promise.all(
			convos.map(async (c) => {
				let label = 'Team Chat';
				if (c.type === 'shift') {
					label = c.shift_date ? `Shift · ${new Date(c.shift_date).toLocaleDateString()}` : 'Shift group';
				} else if (c.type === 'direct') {
					const { data: others } = await supabase
						.from('chat_conversation_members')
						.select('profiles(full_name)')
						.eq('conversation_id', c.id)
						.neq('profile_id', myId);
					const other = others?.[0]?.profiles as { full_name: string } | { full_name: string }[] | undefined;
					const otherProfile = Array.isArray(other) ? other[0] : other;
					label = otherProfile?.full_name ?? 'Direct message';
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

				return { id: c.id, label, lastMessage: lastMsg?.body ?? null, lastMessageAt: lastMsg?.created_at ?? null, unread };
			})
		);

		summaries.sort((a, b) => new Date(b.lastMessageAt ?? 0).getTime() - new Date(a.lastMessageAt ?? 0).getTime());
		conversations = summaries;
		loading = false;
	}

	$effect(() => {
		load();
	});
</script>

<div class="screen">
	<div class="page-header">
		<h1>Team Chat</h1>
		<a class="new-btn" href="/chat/new">+ New</a>
	</div>

	{#if loading}
		<p class="muted">Loading…</p>
	{:else if conversations.length === 0}
		<p class="muted">No conversations yet.</p>
	{:else}
		<ul class="list">
			{#each conversations as c (c.id)}
				<li>
					<a class="card" href={`/chat/${c.id}`}>
						<span class="label">
							{c.label}
							{#if c.unread}<span class="dot"></span>{/if}
						</span>
						{#if c.lastMessage}<span class="preview">{c.lastMessage}</span>{/if}
					</a>
				</li>
			{/each}
		</ul>
	{/if}
</div>

<style>
	.screen {
		display: flex;
		flex-direction: column;
		gap: 16px;
	}
	.page-header {
		display: flex;
		align-items: center;
		justify-content: space-between;
	}
	h1 {
		font-size: 20px;
		margin: 0;
	}
	.new-btn {
		font-size: 13px;
		font-weight: 600;
		color: var(--primary-dark, #111);
		text-decoration: none;
	}
	.list {
		list-style: none;
		margin: 0;
		padding: 0;
		display: flex;
		flex-direction: column;
		gap: 8px;
	}
	.card {
		background: var(--surface, #fff);
		border: 1px solid var(--border, #eee);
		border-radius: var(--radius-sm, 10px);
		padding: 14px;
		display: flex;
		flex-direction: column;
		gap: 4px;
		text-decoration: none;
		color: var(--text, #111);
	}
	.label {
		font-weight: 600;
		display: flex;
		align-items: center;
		gap: 6px;
	}
	.preview {
		font-size: 13px;
		color: var(--muted-2, #888);
		overflow: hidden;
		text-overflow: ellipsis;
		white-space: nowrap;
	}
	.dot {
		width: 7px;
		height: 7px;
		border-radius: 50%;
		background: var(--danger, #c0392b);
	}
	.muted {
		color: var(--muted-2, #888);
		font-size: 13px;
	}
</style>
