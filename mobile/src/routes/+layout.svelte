<script lang="ts">
	import '$shared/styles/tokens.css';
	import { goto } from '$app/navigation';
	import { page } from '$app/state';
	import { auth } from '$lib/auth.svelte';
	import { initPushHandlers } from '$lib/push.svelte';
	import UrgentAnnouncementPopup from '$lib/components/UrgentAnnouncementPopup.svelte';

	let { children } = $props();

	$effect(() => {
		auth.init();
		initPushHandlers();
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
	<UrgentAnnouncementPopup
		announcements={auth.bootstrap?.urgentAnnouncements ?? []}
		myProfileId={auth.bootstrap?.profile?.id}
	/>
{/if}

<style>
	/* A real touch-driven native shell needs more breathing room than the
	   web app's mobile-breakpoint chrome (which shares screen space with a
	   pointer-driven desktop layout) - taller header and a taller, better
	   spaced tab bar for comfortable thumb targets. */
	:global(:root) {
		--header-h: 60px;
		--bottom-nav-h: 72px;
	}

	/* A native app shell shouldn't pinch-zoom/double-tap-zoom like a browser
	   tab - the viewport meta tag (maximum-scale=1, user-scalable=no) covers
	   most WebViews, but touch-action is the more reliable belt-and-suspenders
	   way to actually suppress the pinch gesture itself. */
	:global(html),
	:global(body) {
		touch-action: pan-x pan-y;
	}

	/* tokens.css's .card-header is a tight flex row on phone-width screens,
	   and .btn sets white-space: nowrap - without an explicit flex-shrink,
	   a "View all" button can get squeezed below its own text width and
	   bleed past the edge of the screen instead of wrapping/shrinking. Give
	   the button priority to keep its full width and let the title (which
	   has no nowrap) wrap or truncate first. */
	:global(.card-header) {
		flex-wrap: nowrap;
	}
	:global(.card-header .card-title) {
		min-width: 0;
		overflow: hidden;
		text-overflow: ellipsis;
		white-space: nowrap;
	}
	:global(.card-header .btn) {
		flex-shrink: 0;
	}

	.boot-screen {
		min-height: 100dvh;
		display: flex;
		align-items: center;
		justify-content: center;
		color: var(--muted-2);
		font-size: 14px;
		padding: env(safe-area-inset-top) env(safe-area-inset-right) env(safe-area-inset-bottom) env(safe-area-inset-left);
		box-sizing: border-box;
	}
</style>
