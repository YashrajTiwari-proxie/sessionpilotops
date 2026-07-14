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
			goto('/dashboard');
		}
	});
</script>

{#if auth.initializing}
	<div class="boot-screen">Loading…</div>
{:else}
	{@render children()}
{/if}

<style>
	/* Single source of truth for the app shell's chrome sizes, referenced via
	   env(safe-area-inset-*) everywhere the header/bottom-nav's actual footprint
	   matters (content padding, the chat thread's full-bleed height) - so the
	   UI never sits under the notch/dynamic island or gets clipped by the home
	   indicator area behind the bottom nav. */
	:global(:root) {
		--mobile-header-h: 52px;
		--mobile-bottom-nav-h: 64px;
	}

	.boot-screen {
		min-height: 100dvh;
		display: flex;
		align-items: center;
		justify-content: center;
		color: var(--muted-2, #6b7280);
		font-size: 14px;
		padding: env(safe-area-inset-top) env(safe-area-inset-right) env(safe-area-inset-bottom) env(safe-area-inset-left);
		box-sizing: border-box;
	}
</style>
