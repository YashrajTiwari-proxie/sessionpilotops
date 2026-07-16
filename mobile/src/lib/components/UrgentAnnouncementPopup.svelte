<script lang="ts">
	import { Store } from '@tauri-apps/plugin-store';
	import { getSupabase } from '$lib/mobileSupabase';

	let {
		announcements,
		myProfileId
	}: {
		announcements: { id: string; title: string; body: string; createdAt: string; authorName: string }[];
		myProfileId?: string | null;
	} = $props();

	// Mirrors the web app's src/lib/components/UrgentAnnouncementPopup.svelte,
	// which the mobile app never had despite already fetching the same
	// urgentAnnouncements data in its bootstrap payload - this closes that gap.
	// Uses a Tauri store instead of localStorage for the dismissed-ids list,
	// matching how the rest of the mobile app persists local device state.

	async function dismissedStore() {
		return Store.load('dismissed-urgent.json');
	}

	let dismissedIds = $state<Set<string>>(new Set());
	let loaded = $state(false);

	$effect(() => {
		(async () => {
			const store = await dismissedStore();
			const ids = (await store.get<string[]>('ids')) ?? [];
			dismissedIds = new Set(ids);
			loaded = true;
		})();
	});

	let queue = $derived(loaded ? announcements.filter((a) => !dismissedIds.has(a.id)) : []);
	let current = $derived(queue[0] ?? null);

	async function dismiss() {
		if (!current) return;
		const id = current.id;

		const next = new Set(dismissedIds);
		next.add(id);
		dismissedIds = next;

		const store = await dismissedStore();
		await store.set('ids', [...next]);
		await store.save();

		// Tapping "Got it" is an explicit acknowledgement - counts as seen just
		// like a regular post does after sitting on screen for a couple seconds.
		if (myProfileId) {
			const supabase = await getSupabase();
			await supabase
				.from('announcement_views')
				.upsert({ announcement_id: id, profile_id: myProfileId }, { onConflict: 'announcement_id,profile_id', ignoreDuplicates: true })
				.then(
					() => {},
					() => {}
				);
		}
	}
</script>

{#if current}
	<div class="urgent-overlay">
		<div class="urgent-card">
			<div class="urgent-icon">🚨</div>
			<p class="urgent-title">{current.title}</p>
			{#if current.body}<p class="urgent-body">{current.body}</p>{/if}
			<p class="urgent-meta">Posted by {current.authorName}</p>
			<button class="btn btn-primary full-width" onclick={dismiss}>Got it</button>
		</div>
	</div>
{/if}

<style>
	.urgent-overlay {
		position: fixed;
		inset: 0;
		background: rgba(17, 19, 24, 0.55);
		z-index: 200;
		display: flex;
		align-items: center;
		justify-content: center;
		padding: 20px;
		box-sizing: border-box;
	}

	.urgent-card {
		width: 100%;
		max-width: 360px;
		background: var(--surface);
		border-radius: var(--radius);
		box-shadow: var(--shadow-md);
		padding: 22px 20px;
		text-align: center;
		animation: slideUp var(--dur) var(--ease);
	}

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
