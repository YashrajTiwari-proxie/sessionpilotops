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

<div class="page-header">
	<div>
		<h1 class="page-title">Team Chat</h1>
	</div>
	<a class="btn btn-ghost" href="/chat/new">+ New</a>
</div>

{#if loading}
	<p class="empty-state">Loading…</p>
{:else if conversations.length === 0}
	<p class="empty-state">No conversations yet.</p>
{:else}
	<div class="card">
		{#each conversations as c (c.id)}
			<a class="list-row conv-row" href={`/chat/${c.id}`}>
				<div style="min-width: 0;">
					<p class="row-title conv-label">
						{c.label}
						{#if c.unread}<span class="dot"></span>{/if}
					</p>
					{#if c.lastMessage}<p class="row-meta conv-preview">{c.lastMessage}</p>{/if}
				</div>
			</a>
		{/each}
	</div>
{/if}

<style>
	.conv-row {
		text-decoration: none;
		color: inherit;
		display: block;
	}
	.conv-label {
		display: flex;
		align-items: center;
		gap: 6px;
	}
	.conv-preview {
		overflow: hidden;
		text-overflow: ellipsis;
		white-space: nowrap;
		max-width: 260px;
	}
	.dot {
		width: 7px;
		height: 7px;
		border-radius: 50%;
		background: var(--danger);
		flex: 0 0 auto;
	}
</style>
