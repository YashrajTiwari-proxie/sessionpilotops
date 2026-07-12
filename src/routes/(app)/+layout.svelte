<script lang="ts">
	import { page } from '$app/state';
	import { navGroupsForRole, filterByFeatures, mobileNavForRole } from '$lib/nav';
	import UrgentAnnouncementPopup from '$lib/components/UrgentAnnouncementPopup.svelte';

	let { children, data } = $props();

	$effect(() => {
		const ping = () => fetch('/api/presence', { method: 'POST' }).catch(() => {});
		ping();
		const t = setInterval(ping, 45000);
		return () => clearInterval(t);
	});

	const PLATFORM_NAV_ITEM = {
		href: '/platform',
		label: 'Platform Overview',
		icon: '<path d="M3 3h7v7H3zM14 3h7v7h-7zM14 14h7v7h-7zM3 14h7v7H3z"/>',
		roles: [],
		group: 'Platform'
	};

	let groups = $derived([
		...(data.profile?.is_platform_admin ? [{ group: 'Platform', items: [PLATFORM_NAV_ITEM] }] : []),
		...navGroupsForRole(data.profile?.role)
			.map((g) => ({ ...g, items: filterByFeatures(g.items, data.featureFlags) }))
			.filter((g) => g.items.length > 0)
	]);
	let mobileItems = $derived(mobileNavForRole(data.profile?.role, data.featureFlags));

	let initials = $derived(
		(data.profile?.full_name ?? data.user?.email ?? '?')
			.split(' ')
			.map((part: string) => part[0])
			.slice(0, 2)
			.join('')
			.toUpperCase()
	);

	function isActive(href: string) {
		return page.url.pathname === href || page.url.pathname.startsWith(href + '/');
	}
</script>

{#snippet navGroups()}
	{#each groups as group (group.group)}
		<div class="sidebar-section">
			<p class="section-label">{group.group}</p>
			<ul class="nav-list">
				{#each group.items as item (item.href)}
					<li>
						<a href={item.href} class="nav-link" class:active={isActive(item.href)}>
							<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
								{@html item.icon}
							</svg>
							{item.label}
							{#if item.href === '/chat' && data.hasUnreadChat}<span class="nav-unread-dot"></span>{/if}
						</a>
					</li>
				{/each}
			</ul>
		</div>
	{/each}
{/snippet}

<div class="shell">
	<header class="header">
		<img src="/branding/logo-dark.png" alt="SessionPilot OPS" class="header-logo" />
		<div class="header-user">
			<a href="/you" class="header-avatar" title={data.profile?.full_name ?? data.user?.email ?? 'Account'}>{initials}</a>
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
			{@render navGroups()}
		</nav>

		<main class="main">
			<div class="main-inner">
				{@render children()}
			</div>
		</main>
	</div>

	<nav class="bottom-nav">
		{#each mobileItems as item (item.href)}
			<a href={item.href} class="bottom-nav-link" class:active={isActive(item.href)}>
				<span class="bottom-nav-icon-wrap">
					<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
						{@html item.icon}
					</svg>
					{#if item.href === '/chat' && data.hasUnreadChat}<span class="nav-unread-dot bottom"></span>{/if}
				</span>
				<span>{item.label.split(' ')[0]}</span>
			</a>
		{/each}
		<a href="/you" class="bottom-nav-link" class:active={isActive('/you')}>
			<span class="bottom-nav-avatar">{initials}</span>
			<span>You</span>
		</a>
	</nav>
</div>

<UrgentAnnouncementPopup announcements={data.urgentAnnouncements ?? []} myProfileId={data.profile?.id} />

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

	.header-logo {
		height: 18px;
		width: auto;
	}

	.header-user {
		display: flex;
		align-items: center;
		gap: 8px;
	}

	.header-avatar {
		width: 26px;
		height: 26px;
		border-radius: 50%;
		background: var(--muted-2);
		color: var(--surface);
		display: flex;
		align-items: center;
		justify-content: center;
		font-size: 10px;
		font-weight: 700;
		text-decoration: none;
		flex: 0 0 auto;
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

	.nav-unread-dot {
		width: 7px;
		height: 7px;
		border-radius: 50%;
		background: var(--danger);
		flex: 0 0 auto;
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
		border: 1.5px solid var(--surface);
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
		max-width: 1080px;
		width: 100%;
		margin: 0 auto;
		padding: 24px 28px calc(var(--bottom-nav-h) + 24px);
		animation: fadeIn var(--dur) var(--ease);
	}

	.bottom-nav {
		display: none;
	}

	.bottom-nav-avatar {
		width: 20px;
		height: 20px;
		border-radius: 50%;
		background: var(--muted-2);
		color: var(--surface);
		display: flex;
		align-items: center;
		justify-content: center;
		font-size: 9px;
		font-weight: 700;
	}

	.bottom-nav-link.active .bottom-nav-avatar {
		background: var(--primary-dark);
	}

	@media (max-width: 768px) {
		.sidebar {
			display: none;
		}

		.header-user {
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
	}
</style>
