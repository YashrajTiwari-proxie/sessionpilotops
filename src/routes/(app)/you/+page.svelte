<script lang="ts">
	import { page } from '$app/state';
	import { navGroupsForRole, filterByFeatures } from '$lib/nav';
	import type { PageData } from './$types';

	let { data }: { data: PageData } = $props();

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

<svelte:head>
	<title>You - SessionPilot OPS</title>
</svelte:head>

<div class="you-profile">
	<span class="you-avatar">{initials}</span>
	<p class="you-name">{data.profile?.full_name ?? data.user?.email}</p>
	<p class="you-role">{data.profile?.role?.replace('_', ' ') ?? ''}</p>
</div>

{#each groups as group (group.group)}
	<div class="you-section">
		<p class="section-label">{group.group}</p>
		<ul class="you-list">
			{#each group.items as item (item.href)}
				<li>
					<a href={item.href} class="you-link" class:active={isActive(item.href)}>
						<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
							{@html item.icon}
						</svg>
						{item.label}
						{#if item.href === '/chat' && data.hasUnreadChat}<span class="you-unread-dot"></span>{/if}
					</a>
				</li>
			{/each}
		</ul>
	</div>
{/each}

<form method="POST" action="/logout" class="logout-form">
	<button class="btn btn-danger full-width" type="submit">Log out</button>
</form>

<style>
	.you-profile {
		display: flex;
		flex-direction: column;
		align-items: center;
		gap: 6px;
		padding: 20px 0 24px;
	}

	.you-avatar {
		width: 64px;
		height: 64px;
		border-radius: 50%;
		background: var(--primary);
		color: var(--primary-text);
		display: flex;
		align-items: center;
		justify-content: center;
		font-size: 22px;
		font-weight: 700;
		user-select: none;
	}

	.you-name {
		font-size: 16px;
		font-weight: 700;
		margin-top: 4px;
	}

	.you-role {
		font-size: 12.5px;
		color: var(--muted);
		text-transform: capitalize;
	}

	.you-section {
		margin-bottom: 18px;
	}

	.you-list {
		list-style: none;
		margin: 8px 0 0;
		padding: 0;
		display: flex;
		flex-direction: column;
		gap: 2px;
		background: var(--surface);
		border: 1px solid var(--border-2);
		border-radius: var(--radius);
		overflow: hidden;
	}

	.you-link {
		position: relative;
		display: flex;
		align-items: center;
		gap: 10px;
		padding: 12px 14px;
		text-decoration: none;
		color: var(--text-2);
		font-size: 13.5px;
		border-bottom: 1px solid var(--border-2);
		transition: background var(--dur) var(--ease), color var(--dur) var(--ease);
	}

	.you-list li:last-child .you-link {
		border-bottom: none;
	}

	.you-link svg {
		color: var(--muted-2);
		flex: 0 0 auto;
	}

	.you-link:hover {
		background: var(--surface-2);
	}

	.you-link.active {
		color: var(--primary-dark);
		font-weight: 600;
		background: var(--primary-soft);
	}

	.you-link.active svg {
		color: var(--primary-dark);
	}

	.you-unread-dot {
		width: 7px;
		height: 7px;
		border-radius: 50%;
		background: var(--danger);
		margin-left: auto;
	}

	.logout-form {
		margin-top: 8px;
		padding-bottom: 8px;
	}
</style>
