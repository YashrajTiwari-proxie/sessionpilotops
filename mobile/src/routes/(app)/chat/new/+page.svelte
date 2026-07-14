<script lang="ts">
	import { goto } from '$app/navigation';
	import { getSupabase } from '$lib/mobileSupabase';
	import { auth } from '$lib/auth.svelte';
	import { loadDirectContacts, startOrOpenDirectMessage } from '$lib/chatContacts';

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

		const [allTeammatesRes, directContacts] = await Promise.all([
			supabase.from('profiles').select('id, full_name, avatar_url, role').eq('restaurant_id', restaurantId).neq('id', myId).order('full_name'),
			loadDirectContacts(supabase, myId, restaurantId)
		]);

		// Only people without an ongoing 1:1 conversation already - those are
		// reachable directly from the chat list.
		const alreadyContacted = new Set([...directContacts.values()].map((c) => c.id));
		teammates = (allTeammatesRes.data ?? []).filter((t) => !alreadyContacted.has(t.id));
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
			const conversationId = await startOrOpenDirectMessage(supabase, myId, restaurantId, teammate.id);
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
	<p class="empty-state">You're already in touch with everyone.</p>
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
