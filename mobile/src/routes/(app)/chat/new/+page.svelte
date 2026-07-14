<script lang="ts">
	import { goto } from '$app/navigation';
	import { getSupabase } from '$lib/mobileSupabase';
	import { auth } from '$lib/auth.svelte';

	type Teammate = { id: string; full_name: string; avatar_url: string | null; role: string };

	let teammates = $state<Teammate[]>([]);
	let loading = $state(true);
	let startingId = $state<string | null>(null);
	let error = $state<string | null>(null);

	async function load() {
		loading = true;
		const supabase = await getSupabase();
		const restaurantId = auth.bootstrap?.profile?.restaurant_id;
		const myId = auth.user?.id;
		if (!restaurantId || !myId) {
			loading = false;
			return;
		}

		const { data } = await supabase
			.from('profiles')
			.select('id, full_name, avatar_url, role')
			.eq('restaurant_id', restaurantId)
			.neq('id', myId)
			.order('full_name');

		teammates = data ?? [];
		loading = false;
	}

	$effect(() => {
		load();
	});

	function initialsOf(name: string) {
		return name.split(' ').map((p) => p[0]).filter(Boolean).slice(0, 2).join('').toUpperCase();
	}

	// Mirrors the web app's startDirectMessage action, run directly against
	// Supabase here since mobile chat already talks to Supabase directly for
	// everything else (realtime, storage) rather than through the JSON API.
	async function startChat(other: Teammate) {
		error = null;
		startingId = other.id;
		try {
			const supabase = await getSupabase();
			const myId = auth.user?.id;
			const restaurantId = auth.bootstrap?.profile?.restaurant_id;
			if (!myId || !restaurantId) return;

			const { data: directConvos } = await supabase
				.from('chat_conversations')
				.select('id')
				.eq('restaurant_id', restaurantId)
				.eq('type', 'direct');
			const convIds = (directConvos ?? []).map((c) => c.id);

			if (convIds.length) {
				const { data: members } = await supabase
					.from('chat_conversation_members')
					.select('conversation_id, profile_id')
					.in('conversation_id', convIds);
				const byConv = new Map<string, Set<string>>();
				for (const m of members ?? []) {
					const set = byConv.get(m.conversation_id) ?? new Set<string>();
					set.add(m.profile_id);
					byConv.set(m.conversation_id, set);
				}
				for (const [convId, memberSet] of byConv) {
					if (memberSet.size === 2 && memberSet.has(myId) && memberSet.has(other.id)) {
						goto(`/chat/${convId}`);
						return;
					}
				}
			}

			// Generate the id ourselves and skip .select(): asking Postgres to return
			// the new row re-runs the SELECT policy against it, which can't see this
			// same in-progress INSERT's row yet - matches the web app's same fix.
			const conversationId = crypto.randomUUID();
			const { error: createError } = await supabase
				.from('chat_conversations')
				.insert({ id: conversationId, restaurant_id: restaurantId, type: 'direct', created_by: myId });
			if (createError) throw createError;

			const { error: selfError } = await supabase.from('chat_conversation_members').insert({ conversation_id: conversationId, profile_id: myId });
			if (selfError) throw selfError;

			const { error: memberError } = await supabase.from('chat_conversation_members').insert({ conversation_id: conversationId, profile_id: other.id });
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
		<h1 class="page-title">New Chat</h1>
	</div>
	<a class="back-link" href="/chat">Cancel</a>
</div>

{#if error}<p class="field-error" style="margin-bottom: 13px;">{error}</p>{/if}

{#if loading}
	<p class="empty-state">Loading…</p>
{:else if teammates.length === 0}
	<p class="empty-state">No teammates found.</p>
{:else}
	<div class="card">
		{#each teammates as teammate (teammate.id)}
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
	</div>
{/if}

<style>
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
