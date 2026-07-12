<script lang="ts">
	import { page } from '$app/state';

	let { children } = $props();

	const NAV = [
		{
			href: '/admin',
			label: 'Dashboard',
			icon: '<rect x="3" y="3" width="7" height="9" rx="1"/><rect x="14" y="3" width="7" height="5" rx="1"/><rect x="14" y="12" width="7" height="9" rx="1"/><rect x="3" y="16" width="7" height="5" rx="1"/>'
		},
		{
			href: '/admin/restaurants',
			label: 'Restaurants',
			icon: '<path d="M3 9l9-6 9 6v10a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V9z"/><path d="M9 21V12h6v9"/>'
		},
		{
			href: '/admin/invoices',
			label: 'Invoices',
			icon: '<path d="M6 2h12v20l-3-2-3 2-3-2-3 2V2z"/><path d="M9 7h6M9 11h6"/>'
		},
		{
			href: '/admin/plans',
			label: 'Plans',
			icon: '<path d="M20.5 7.3 12 2 3.5 7.3v9.4L12 22l8.5-5.3z"/><path d="M12 22V12M20.5 7.3 12 12 3.5 7.3"/>'
		},
		{
			href: '/admin/settings',
			label: 'Company Settings',
			icon: '<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06A1.65 1.65 0 0 0 4.6 15a1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06A1.65 1.65 0 0 0 9 4.6a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06A1.65 1.65 0 0 0 19.4 9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z"/>'
		}
	];

	let drawerOpen = $state(false);

	function isActive(href: string) {
		if (href === '/admin') return page.url.pathname === '/admin';
		return page.url.pathname === href || page.url.pathname.startsWith(href + '/');
	}

	function closeDrawer() {
		drawerOpen = false;
	}
</script>

{#snippet navList(onNavigate: (() => void) | null)}
	<div class="sidebar-section">
		<p class="section-label">Super Admin</p>
		<ul class="nav-list">
			{#each NAV as item (item.href)}
				<li>
					<a href={item.href} class="nav-link" class:active={isActive(item.href)} onclick={onNavigate}>
						<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
							{@html item.icon}
						</svg>
						{item.label}
					</a>
				</li>
			{/each}
		</ul>
	</div>
{/snippet}

<div class="shell">
	<header class="header">
		<div class="header-brand">
			<button class="icon-btn btn btn-ghost menu-toggle" title="Menu" onclick={() => (drawerOpen = !drawerOpen)}>
				<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round">
					<path d="M3 6h18M3 12h18M3 18h18" />
				</svg>
			</button>
			<img src="/branding/logo-dark.png" alt="SessionPilot" class="header-logo" />
			<span class="admin-brand-tag">Super Admin</span>
		</div>
		<div class="header-user">
			<div class="user-chip">
				<span class="avatar">SA</span>
				<div class="user-meta">
					<span class="user-name">SessionPilot</span>
					<span class="user-role">super admin</span>
				</div>
			</div>
			<form method="POST" action="/logout">
				<button class="btn btn-ghost icon-btn" title="Log out" type="submit">
					<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
						<path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" />
						<path d="M16 17l5-5-5-5M21 12H9" />
					</svg>
				</button>
			</form>
		</div>
	</header>

	<div class="body">
		<nav class="sidebar">
			{@render navList(null)}
		</nav>

		<main class="main">
			<div class="main-inner">
				{@render children()}
			</div>
		</main>
	</div>

	<nav class="bottom-nav">
		{#each NAV as item (item.href)}
			<a href={item.href} class="bottom-nav-link" class:active={isActive(item.href)}>
				<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
					{@html item.icon}
				</svg>
				<span>{item.label.split(' ')[0]}</span>
			</a>
		{/each}
	</nav>
</div>

{#if drawerOpen}
	<div class="drawer-overlay" onclick={closeDrawer} role="presentation"></div>
	<nav class="drawer">
		{@render navList(closeDrawer)}
	</nav>
{/if}

<style>
	.shell {
		min-height: 100dvh;
		display: flex;
		flex-direction: column;
	}

	.header {
		height: var(--header-h);
		flex: 0 0 auto;
		display: flex;
		align-items: center;
		justify-content: space-between;
		padding: 0 16px;
		background: var(--surface);
		border-bottom: 1px solid var(--border);
		position: sticky;
		top: 0;
		z-index: 20;
	}

	.header-brand {
		display: flex;
		align-items: center;
		gap: 10px;
		min-width: 0;
	}

	.menu-toggle {
		display: none;
	}

	.header-logo {
		height: 18px;
		width: auto;
		flex: 0 0 auto;
	}

	.admin-brand-tag {
		font-size: 10.5px;
		font-weight: 600;
		text-transform: uppercase;
		letter-spacing: 0.04em;
		color: var(--primary-dark);
		background: var(--primary-soft);
		padding: 3px 8px;
		border-radius: var(--radius-sm);
		white-space: nowrap;
	}

	.header-user {
		display: flex;
		align-items: center;
		gap: 10px;
		min-width: 0;
	}

	.user-chip {
		display: flex;
		align-items: center;
		gap: 8px;
		min-width: 0;
	}

	.user-meta {
		display: flex;
		flex-direction: column;
		line-height: 1.2;
		min-width: 0;
	}

	.user-name {
		font-size: 12.5px;
		font-weight: 500;
		color: var(--text);
		white-space: nowrap;
	}

	.user-role {
		font-size: 10.5px;
		color: var(--muted);
	}

	.body {
		flex: 1;
		display: flex;
		min-height: 0;
	}

	.sidebar {
		width: var(--sidebar-w);
		flex: 0 0 auto;
		background: var(--surface);
		border-right: 1px solid var(--border);
		padding: 8px 0 20px;
		overflow-y: auto;
		position: sticky;
		top: var(--header-h);
		height: calc(100dvh - var(--header-h));
	}

	.sidebar-section {
		padding: 12px 14px 2px;
	}

	.nav-list {
		list-style: none;
		margin: 8px 0 0;
		padding: 0;
		display: flex;
		flex-direction: column;
		gap: 2px;
	}

	.nav-link {
		position: relative;
		display: flex;
		align-items: center;
		gap: 10px;
		padding: 8px 10px;
		border-radius: var(--radius-sm);
		text-decoration: none;
		color: var(--text-2);
		font-size: 13px;
		transition: background var(--dur) var(--ease), color var(--dur) var(--ease);
	}

	.nav-link svg {
		color: var(--muted-2);
		transition: color var(--dur) var(--ease);
		flex: 0 0 auto;
	}

	.nav-link:hover {
		background: var(--surface-2);
		color: var(--text);
	}

	.nav-link:hover svg {
		color: var(--muted);
	}

	.nav-link.active {
		background: var(--primary-soft);
		color: var(--primary-dark);
		font-weight: 600;
	}

	.nav-link.active svg {
		color: var(--primary-dark);
	}

	.nav-link.active::before {
		content: '';
		position: absolute;
		left: -14px;
		top: 6px;
		bottom: 6px;
		width: 3px;
		border-radius: 0 3px 3px 0;
		background: var(--primary-dark);
	}

	.main {
		flex: 1;
		min-width: 0;
	}

	.main-inner {
		max-width: 1100px;
		width: 100%;
		margin: 0 auto;
		padding: 24px 28px calc(var(--bottom-nav-h) + 24px);
		animation: fadeIn var(--dur) var(--ease);
	}

	.bottom-nav {
		display: none;
	}

	.drawer-overlay {
		display: none;
	}

	.drawer {
		display: none;
	}

	@media (max-width: 768px) {
		.menu-toggle {
			display: inline-flex;
		}

		.user-meta {
			display: none;
		}

		.sidebar {
			display: none;
		}

		.main-inner {
			padding: 16px 14px calc(var(--bottom-nav-h) + 16px);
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
			display: flex;
			flex-direction: column;
			align-items: center;
			justify-content: center;
			gap: 3px;
			background: none;
			border: none;
			color: var(--muted-2);
			font-size: 10px;
			font-weight: 500;
			text-decoration: none;
			cursor: pointer;
			transition: color var(--dur) var(--ease);
		}

		.bottom-nav-link.active {
			color: var(--primary-dark);
		}

		.drawer-overlay {
			display: block;
			position: fixed;
			inset: 0;
			background: rgba(0, 0, 0, 0.45);
			backdrop-filter: blur(5px);
			z-index: 30;
			animation: fadeIn var(--dur) var(--ease);
		}

		.drawer {
			display: block;
			position: fixed;
			top: 0;
			left: 0;
			bottom: 0;
			width: min(290px, 82vw);
			background: var(--surface);
			z-index: 31;
			animation: slideIn var(--dur) var(--ease);
			overflow-y: auto;
			padding: 8px 0 20px;
			box-shadow: var(--shadow-md);
		}
	}

	@keyframes slideIn {
		from {
			transform: translateX(-100%);
		}
		to {
			transform: translateX(0);
		}
	}
</style>
