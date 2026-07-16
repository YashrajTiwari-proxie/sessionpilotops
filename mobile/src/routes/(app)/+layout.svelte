<script lang="ts">
	import { goto } from '$app/navigation';
	import { page } from '$app/state';
	import { filterByFeatures } from '$shared/nav';
	import { auth } from '$lib/auth.svelte';
	import { chatUi } from '$lib/chatUi.svelte';
	import ConnectivityBadge from '$lib/components/ConnectivityBadge.svelte';

	let { children } = $props();

	// Fixed regardless of role - unlike the web app, this mobile client only
	// ever built the employee-facing subset (no schedule/employees/payroll/
	// etc. screens exist here), so $shared/nav's mobileNavForRole (which
	// assumes the full route set exists and varies by role) would point
	// managers/owners at routes that 404 in this app's router.
	//
	// Capped at 5 items + You (both iOS and Android guidelines treat 5 as the
	// max comfortable tab bar count) - Announcements moved to the You screen's
	// "More" list instead, since Dashboard already surfaces it as its own card.
	const MOBILE_NAV_ITEMS = [
		{
			href: '/dashboard',
			label: 'Dashboard',
			icon: '<rect x="3" y="3" width="7" height="9" rx="1"/><rect x="14" y="3" width="7" height="5" rx="1"/><rect x="14" y="12" width="7" height="9" rx="1"/><rect x="3" y="16" width="7" height="5" rx="1"/>'
		},
		{
			href: '/chat',
			label: 'Chat',
			icon: '<path d="M21 11.5a8.38 8.38 0 0 1-.9 3.8 8.5 8.5 0 0 1-7.6 4.7 8.38 8.38 0 0 1-3.8-.9L3 21l1.9-5.7a8.38 8.38 0 0 1-.9-3.8 8.5 8.5 0 0 1 4.7-7.6 8.38 8.38 0 0 1 3.8-.9h.5a8.48 8.48 0 0 1 8 8v.5z"/>',
			featureKey: 'chat'
		},
		{
			href: '/my-shifts',
			label: 'Shifts',
			icon: '<rect x="3" y="4" width="18" height="18" rx="2"/><path d="M16 2v4M8 2v4M3 10h18"/><path d="M8 14h.01M12 14h.01M16 14h.01M8 18h.01M12 18h.01"/>',
			featureKey: 'my_shifts'
		},
		{
			href: '/checklists',
			label: 'Checklists',
			icon: '<path d="M9 11l3 3L22 4"/><path d="M21 12v7a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11"/>',
			featureKey: 'checklists'
		}
	];

	let profile = $derived(auth.bootstrap?.profile ?? null);
	let items = $derived(filterByFeatures(MOBILE_NAV_ITEMS, auth.bootstrap?.featureFlags));

	// Conversation threads go full-screen (no tab bar) like a normal chat app -
	// they need all the vertical room they can get for messages + composer,
	// and the tab bar was leaving an awkward gap below the composer since two
	// independently-sized fixed elements (composer safe-area padding, tab bar)
	// had to line up exactly. Not /chat itself (the list) or /chat/new (the
	// "start a chat" picker) - both are normal padded screens with the tab bar.
	let isChatThread = $derived(page.url.pathname.startsWith('/chat/') && page.url.pathname !== '/chat/new');

	function isActive(href: string) {
		return page.url.pathname === href || page.url.pathname.startsWith(href + '/');
	}

	function initials(name: string) {
		return name.split(' ').map((p) => p[0]).filter(Boolean).slice(0, 2).join('').toUpperCase();
	}

	async function handleLogout() {
		await auth.logout();
		goto('/login');
	}
</script>

{#if !auth.session}
	<div class="redirecting">Redirecting…</div>
{:else}
	<div class="shell">
		<header class="header">
			{#if isChatThread}
				<button class="btn btn-ghost icon-btn" title="Back to chats" onclick={() => goto('/chat')}>
					<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
						<path d="M15 18l-6-6 6-6" />
					</svg>
				</button>
				<span class="header-title">{chatUi.threadTitle ?? 'Chat'}</span>
				<span class="header-spacer"></span>
			{:else}
				<span class="header-brand">
					<img src="/branding/logo-dark.png" alt="SessionPilot OPS" class="header-logo" />
					<ConnectivityBadge />
				</span>
				<button class="btn btn-ghost icon-btn" title="Log out" onclick={handleLogout}>
					<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
						<path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" />
						<path d="M16 17l5-5-5-5M21 12H9" />
					</svg>
				</button>
			{/if}
		</header>

		<main class="main-inner" class:full-bleed={isChatThread}>
			{@render children()}
		</main>

		{#if !isChatThread}
			<nav class="bottom-nav">
				{#each items as item (item.href)}
					<a href={item.href} class="bottom-nav-link" class:active={isActive(item.href)}>
						<span class="bottom-nav-icon-wrap">
							<svg width="21" height="21" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
								{@html item.icon}
							</svg>
							{#if item.href === '/chat' && auth.bootstrap?.hasUnreadChat}<span class="nav-unread-dot bottom"></span>{/if}
						</span>
						<span class="bottom-nav-label">{item.label}</span>
					</a>
				{/each}
				<a href="/you" class="bottom-nav-link" class:active={isActive('/you')}>
					<span class="bottom-nav-avatar">{initials(profile?.full_name ?? '?')}</span>
					<span>You</span>
				</a>
			</nav>
		{/if}
	</div>
{/if}

<style>
	.redirecting {
		min-height: 100dvh;
		display: flex;
		align-items: center;
		justify-content: center;
		color: var(--muted-2);
	}

	.shell {
		/* A hard cap, not min-height - flex-grow only has a definite budget
		   to distribute when the container's own size is definite. With
		   min-height (a floor, not a cap), the browser falls back to sizing
		   .shell off its children's natural content height, which for a
		   long chat thread means the whole page grows instead of .main-inner
		   clipping into an internally-scrolling region - the composer then
		   just moves wherever page-level scroll puts it instead of staying
		   fixed at the bottom. */
		height: 100dvh;
		display: flex;
		flex-direction: column;
	}

	.header {
		height: calc(var(--header-h) + env(safe-area-inset-top));
		flex: 0 0 auto;
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: 10px;
		padding: env(safe-area-inset-top) 16px 0 16px;
		box-sizing: border-box;
		background: var(--surface);
		border-bottom: 1px solid var(--border);
		position: sticky;
		top: 0;
		z-index: 20;
	}

	.header-brand {
		display: inline-flex;
		align-items: center;
		gap: 7px;
	}

	.header-logo {
		height: 18px;
		width: auto;
	}

	.header-title {
		font-size: 15px;
		font-weight: 700;
	}

	.header-spacer {
		width: 32px;
		flex: 0 0 auto;
	}

	.main-inner {
		flex: 1;
		min-height: 0;
		overflow-y: auto;
		-webkit-overflow-scrolling: touch;
		padding: 16px 14px calc(var(--bottom-nav-h) + env(safe-area-inset-bottom) + 16px);
		animation: fadeIn var(--dur) var(--ease);
	}

	.main-inner.full-bleed {
		padding: 0;
		display: flex;
		flex-direction: column;
		/* .shell only sets min-height:100dvh (a floor, not a cap), and nothing
		   in the chain down to the chat thread's own .messages had an
		   overflow boundary - without one, the whole page grows to fit the
		   message list instead of clipping it into an internally-scrolling
		   region, so .messages' own overflow-y:auto never actually engages
		   (the page scrolls instead). Only chat threads need this containment;
		   every other screen intentionally scrolls as a normal page. */
		overflow: hidden;
	}

	.bottom-nav {
		display: flex;
		position: fixed;
		bottom: 0;
		left: 0;
		right: 0;
		height: var(--bottom-nav-h);
		background: var(--surface);
		border-top: 1px solid var(--border);
		z-index: 20;
		padding-bottom: env(safe-area-inset-bottom);
	}

	.bottom-nav-link {
		flex: 1;
		min-width: 0;
		display: flex;
		flex-direction: column;
		align-items: center;
		justify-content: center;
		gap: 5px;
		padding: 0 4px;
		background: none;
		border: none;
		color: var(--muted-2);
		font-size: 11px;
		font-weight: 500;
		text-decoration: none;
		transition: color var(--dur) var(--ease);
	}

	.bottom-nav-label {
		max-width: 100%;
		overflow: hidden;
		text-overflow: ellipsis;
		white-space: nowrap;
	}

	.bottom-nav-link.active {
		color: var(--primary-dark);
	}

	.bottom-nav-icon-wrap {
		position: relative;
		display: inline-flex;
	}

	.nav-unread-dot.bottom {
		position: absolute;
		top: -2px;
		right: -3px;
		width: 8px;
		height: 8px;
		border-radius: 50%;
		background: var(--danger);
		border: 1.5px solid var(--surface);
	}

	.bottom-nav-avatar {
		width: 22px;
		height: 22px;
		border-radius: 50%;
		background: var(--muted-2);
		color: var(--surface);
		display: flex;
		align-items: center;
		justify-content: center;
		font-size: 9.5px;
		font-weight: 700;
	}

	.bottom-nav-link.active .bottom-nav-avatar {
		background: var(--primary-dark);
	}
</style>
