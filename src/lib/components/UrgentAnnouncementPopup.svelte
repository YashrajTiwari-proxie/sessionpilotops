<script lang="ts">
	import Modal from './Modal.svelte';
	import { createClient } from '$lib/supabaseClient';

	let {
		announcements,
		myProfileId
	}: {
		announcements: { id: string; title: string; body: string | null; createdAt: string; authorName: string }[];
		myProfileId?: string | null;
	} = $props();

	const STORAGE_KEY = 'sp-dismissed-urgent';

	function readDismissed(): Set<string> {
		try {
			return new Set(JSON.parse(localStorage.getItem(STORAGE_KEY) ?? '[]'));
		} catch {
			return new Set();
		}
	}

	let queue = $state<typeof announcements>([]);
	let current = $derived(queue[0] ?? null);

	$effect(() => {
		const dismissed = readDismissed();
		queue = announcements.filter((a) => !dismissed.has(a.id));
	});

	function dismiss() {
		if (!current) return;
		const dismissed = readDismissed();
		dismissed.add(current.id);
		localStorage.setItem(STORAGE_KEY, JSON.stringify([...dismissed]));

		// Tapping "Got it" is an explicit acknowledgement - counts as seen just like
		// a regular post does after sitting on screen for a couple of seconds.
		if (myProfileId) {
			createClient()
				.from('announcement_views')
				.upsert({ announcement_id: current.id, profile_id: myProfileId }, { onConflict: 'announcement_id,profile_id', ignoreDuplicates: true })
				.then(() => {}, () => {});
		}

		queue = queue.slice(1);
	}
</script>

{#if current}
	<Modal open={true} title="Urgent announcement" onClose={dismiss} maxWidth="440px">
		<div class="urgent-icon">🚨</div>
		<p class="urgent-title">{current.title}</p>
		{#if current.body}<p class="urgent-body">{current.body}</p>{/if}
		<p class="urgent-meta">Posted by {current.authorName}</p>
		<button class="btn btn-primary full-width" onclick={dismiss}>Got it</button>
	</Modal>
{/if}

<style>
	.urgent-icon {
		font-size: 30px;
		margin-bottom: 6px;
	}

	.urgent-title {
		font-size: 16px;
		font-weight: 700;
		margin-bottom: 8px;
	}

	.urgent-body {
		font-size: 13.5px;
		color: var(--text-2);
		white-space: pre-wrap;
		margin-bottom: 12px;
	}

	.urgent-meta {
		font-size: 11.5px;
		color: var(--muted);
		margin-bottom: 16px;
	}
</style>
