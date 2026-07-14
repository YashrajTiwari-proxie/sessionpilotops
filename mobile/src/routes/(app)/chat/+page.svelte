<script lang="ts">
	import { goto } from '$app/navigation';
	import { getSupabase } from '$lib/mobileSupabase';
	import { auth } from '$lib/auth.svelte';
	import { conversationLabel } from '$lib/chatLabel';

	type ConversationRow = { id: string; type: 'team' | 'direct' | 'shift'; branch_id: string | null; shift_date: string | null };
	type ConversationSummary = { id: string; label: string; lastMessage: string | null; lastMessageAt: string | null; unread: boolean; otherProfileId: string | null };
	type Teammate = { id: string; full_name: string; avatar_url: string | null; role: string };

	let conversations = $state<ConversationSummary[]>([]);
	let otherTeammates = $state<Teammate[]>([]);
	let loading = $state(true);
	let startingId = $state<string | null>(null);
	let error = $state<string | null>(null);

	async function load() {
		loading = true;
		error = null;
		const supabase = await getSupabase();
		const myId = auth.user?.id;
		const restaurantId = auth.bootstrap?.profile?.restaurant_id;
		if (!myId || !restaurantId) {
			loading = false;
			return;
		}

		const [membershipsRes, teammatesRes] = await Promise.all([
			supabase
				.from('chat_conversation_members')
				.select('conversation_id, chat_conversations(id, type, branch_id, shift_date)')
				.eq('profile_id', myId),
			supabase.from('profiles').select('id, full_name, avatar_url, role').eq('restaurant_id', restaurantId).neq('id', myId).order('full_name')
		]);

		const convos = (membershipsRes.data ?? [])
			.map((m) => (Array.isArray(m.chat_conversations) ? m.chat_conversations[0] : m.chat_conversations))
			.filter((c): c is ConversationRow => Boolean(c));

		// Map each direct conversation to the other person in it, so teammates
		// who already have a thread don't get listed twice below.
		const directConvoIds = convos.filter((c) => c.type === 'direct').map((c) => c.id);
		const otherProfileByConvo = new Map<string, string>();
		if (directConvoIds.length) {
			const { data: members } = await supabase
				.from('chat_conversation_members')
				.select('conversation_id, profile_id')
				.in('conversation_id', directConvoIds)
				.neq('profile_id', myId);
			for (const m of members ?? []) otherProfileByConvo.set(m.conversation_id, m.profile_id);
		}

		const summaries = await Promise.all(
			convos.map(async (c) => {
				const label = await conversationLabel(supabase, c, myId);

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

				return {
					id: c.id,
					label,
					lastMessage: lastMsg?.body ?? null,
					lastMessageAt: lastMsg?.created_at ?? null,
					unread,
					otherProfileId: otherProfileByConvo.get(c.id) ?? null
				};
			})
		);

		summaries.sort((a, b) => new Date(b.lastMessageAt ?? 0).getTime() - new Date(a.lastMessageAt ?? 0).getTime());
		conversations = summaries;

		// Every other org member should be reachable here, not just people who
		// already happen to have a conversation - otherwise there's no way to
		// message someone for the first time.
		const alreadyContacted = new Set(summaries.map((s) => s.otherProfileId).filter((id): id is string => Boolean(id)));
		otherTeammates = (teammatesRes.data ?? []).filter((t) => !alreadyContacted.has(t.id));

		loading = false;
	}

	$effect(() => {
		load();
	});

	function initialsOf(name: string) {
		return name.split(' ').map((p) => p[0]).filter(Boolean).slice(0, 2).join('').toUpperCase();
	}

	async function startChat(teammate: Teammate) {
		error = null;
		startingId = teammate.id;
		try {
			const supabase = await getSupabase();
			const myId = auth.user?.id;
			const restaurantId = auth.bootstrap?.profile?.restaurant_id;
			if (!myId || !restaurantId) return;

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
					if (memberSet.size === 2 && memberSet.has(myId) && memberSet.has(teammate.id)) {
						goto(`/chat/${convId}`);
						return;
					}
				}
			}

			// Generate the id ourselves and skip .select(): asking Postgres to
			// return the new row re-runs the SELECT policy against it, which
			// can't see this same in-progress INSERT's row yet.
			const conversationId = crypto.randomUUID();
			const { error: createError } = await supabase
				.from('chat_conversations')
				.insert({ id: conversationId, restaurant_id: restaurantId, type: 'direct', created_by: myId });
			if (createError) throw createError;

			const { error: selfError } = await supabase.from('chat_conversation_members').insert({ conversation_id: conversationId, profile_id: myId });
			if (selfError) throw selfError;

			const { error: memberError } = await supabase.from('chat_conversation_members').insert({ conversation_id: conversationId, profile_id: teammate.id });
			if (memberError) throw memberError;

			goto(`/chat/${conversationId}`);
		} catch (err) {
			error = err instanceof Error ? err.message : 'Could not start that conversation.';
		} finally {
			startingId = null;
		}
	}
</script>

<div class="page-header">
	<div>
		<h1 class="page-title">Team Chat</h1>
	</div>
</div>

{#if error}<p class="field-error" style="margin-bottom: 13px;">{error}</p>{/if}

{#if loading}
	<p class="empty-state">Loading…</p>
{:else}
	{#if conversations.length > 0}
		<div class="card" style="margin-bottom: 14px;">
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

	<div class="card">
		<div class="card-header"><span class="card-title">{conversations.length > 0 ? 'Everyone Else' : 'Everyone'}</span></div>
		<div class="card-body" style="padding: 0;">
			{#if otherTeammates.length === 0}
				<p class="empty-state">{conversations.length > 0 ? "You're in touch with everyone." : 'No teammates found.'}</p>
			{:else}
				{#each otherTeammates as teammate (teammate.id)}
					<button class="list-row teammate-row" disabled={startingId === teammate.id} onclick={() => startChat(teammate)}>
						{#if teammate.avatar_url}
							<img src={teammate.avatar_url} alt="" class="avatar" />
						{:else}
							<span class="avatar">{initialsOf(teammate.full_name)}</span>
						{/if}
						<span class="row-title" style="flex: 1;">{teammate.full_name}</span>
						{#if startingId === teammate.id}<span class="row-meta">Opening…</span>{/if}
					</button>
				{/each}
			{/if}
		</div>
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
	.teammate-row {
		width: 100%;
		background: none;
		border: none;
		font-size: inherit;
		font-family: inherit;
		text-align: left;
		cursor: pointer;
	}
	.teammate-row:disabled {
		opacity: 0.6;
		cursor: not-allowed;
	}
</style>
