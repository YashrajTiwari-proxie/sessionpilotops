<script lang="ts">
	import '$shared/styles/tokens.css';
	import { goto } from '$app/navigation';
	import { page } from '$app/state';
	import { auth } from '$lib/auth.svelte';

	let { children } = $props();

	$effect(() => {
		auth.init();
	});

	$effect(() => {
		if (auth.initializing) return;
		const onLogin = page.url.pathname === '/login';
		if (!auth.session && !onLogin) {
			goto('/login');
		} else if (auth.session && onLogin) {
			goto('/my-shifts');
		}
	});
</script>

{#if auth.initializing}
	<div class="boot-screen">Loading…</div>
{:else}
	{@render children()}
{/if}

<style>
	.boot-screen {
		min-height: 100dvh;
		display: flex;
		align-items: center;
		justify-content: center;
		color: var(--muted-2, #6b7280);
		font-size: 14px;
	}
</style>
