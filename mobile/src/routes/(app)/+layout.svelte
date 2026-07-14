<script lang="ts">
	import { goto } from '$app/navigation';
	import { page } from '$app/state';
	import { filterByFeatures } from '$shared/nav';
	import { auth } from '$lib/auth.svelte';

	let { children } = $props();

	// Fixed regardless of role - unlike the web app, this mobile client only
	// ever built the employee-facing subset (no dashboard/schedule/employees/
	// payroll/etc. screens exist here), so $shared/nav's mobileNavForRole
	// (which assumes the full route set exists and varies by role) would
	// point managers/owners at routes that 404 in this app's router.
	const MOBILE_NAV_ITEMS = [
		{
			href: '/dashboard',
			label: 'Dashboard',
			icon: '<rect x="3" y="3" width="7" height="9" rx="1"/><rect x="14" y="3" width="7" height="5" rx="1"/><rect x="14" y="12" width="7" height="9" rx="1"/><rect x="3" y="16" width="7" height="5" rx="1"/>'
		},
		{
			href: '/announcements',
			label: 'Announcements',
			icon: '<path d="M3 11l18-7-7 18-2.5-7.5L3 11z"/>',
			featureKey: 'announcements'
		},
		{
			href: '/chat',
			label: 'Team Chat',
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
			label: 'Checklists & Routines',
			icon: '<path d="M9 11l3 3L22 4"/><path d="M21 12v7a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11"/>',
			featureKey: 'checklists'
		}
	];

	let profile = $derived(auth.bootstrap?.profile ?? null);
	let items = $derived(filterByFeatures(MOBILE_NAV_ITEMS, auth.bootstrap?.featureFlags));

	function isActive(href: string) {
		return page.url.pathname === href || page.url.pathname.startsWith(href + '/');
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
			<img src="/branding/logo-dark.png" alt="SessionPilot OPS" class="header-logo" />
			<button class="icon-btn" title="Log out" onclick={handleLogout}>
				<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
					<path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" />
					<path d="M16 17l5-5-5-5M21 12H9" />
				</svg>
			</button>
		</header>

		<main class="main">
			{@render children()}
		</main>

		<nav class="bottom-nav">
			{#each items as item (item.href)}
				<a href={item.href} class="bottom-nav-link" class:active={isActive(item.href)}>
					<span class="icon-wrap">
						<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
							{@html item.icon}
						</svg>
						{#if item.href === '/chat' && auth.bootstrap?.hasUnreadChat}<span class="unread-dot"></span>{/if}
					</span>
					<span>{item.label.split(' ')[0]}</span>
				</a>
			{/each}
			<a href="/you" class="bottom-nav-link" class:active={isActive('/you')}>
				<span class="icon-wrap"><span class="avatar">{(profile?.full_name ?? '?').charAt(0).toUpperCase()}</span></span>
				<span>You</span>
			</a>
		</nav>
	</div>
{/if}

<style>
	.redirecting {
		min-height: 100dvh;
		display: flex;
		align-items: center;
		justify-content: center;
		color: var(--muted-2, #6b7280);
	}

	.shell {
		min-height: 100dvh;
		display: flex;
		flex-direction: column;
	}

	.header {
		height: var(--mobile-header-h);
		flex: 0 0 auto;
		display: flex;
		align-items: center;
		justify-content: space-between;
		padding: env(safe-area-inset-top) 16px 0 16px;
		background: var(--surface, #fff);
		border-bottom: 1px solid var(--border, #eee);
		position: sticky;
		top: 0;
		z-index: 20;
	}

	.header-logo {
		height: 18px;
		width: auto;
	}

	.icon-btn {
		background: none;
		border: none;
		color: var(--text-2, #444);
		display: flex;
		align-items: center;
		justify-content: center;
		padding: 6px;
	}

	.main {
		flex: 1;
		min-height: 0;
		padding: 16px 14px calc(var(--mobile-bottom-nav-h) + env(safe-area-inset-bottom) + 16px);
	}

	.bottom-nav {
		display: flex;
		position: fixed;
		bottom: 0;
		left: 0;
		right: 0;
		height: var(--mobile-bottom-nav-h);
		background: var(--surface, #fff);
		border-top: 1px solid var(--border, #eee);
		z-index: 20;
		padding-bottom: env(safe-area-inset-bottom);
	}

	.bottom-nav-link {
		flex: 1;
		display: flex;
		flex-direction: column;
		align-items: center;
		justify-content: center;
		gap: 3px;
		text-decoration: none;
		color: var(--muted-2, #888);
		font-size: 10px;
		font-weight: 500;
	}

	.bottom-nav-link.active {
		color: var(--primary-dark, #111);
	}

	.icon-wrap {
		position: relative;
		display: inline-flex;
	}

	.unread-dot {
		position: absolute;
		top: -2px;
		right: -3px;
		width: 8px;
		height: 8px;
		border-radius: 50%;
		background: var(--danger, #c0392b);
		border: 1.5px solid var(--surface, #fff);
	}

	.avatar {
		width: 20px;
		height: 20px;
		border-radius: 50%;
		background: var(--muted-2, #888);
		color: #fff;
		display: flex;
		align-items: center;
		justify-content: center;
		font-size: 9px;
		font-weight: 700;
	}

	.bottom-nav-link.active .avatar {
		background: var(--primary-dark, #111);
	}
</style>
