<script lang="ts">
	import { goto } from '$app/navigation';
	import EmptyState from '$lib/components/EmptyState.svelte';
	import { formatCurrency } from '$lib/currency';
	import type { PageData } from './$types';

	let { data }: { data: PageData } = $props();

	function initialsOf(name: string) {
		return name
			.split(' ')
			.map((p) => p[0])
			.filter(Boolean)
			.slice(0, 2)
			.join('')
			.toUpperCase();
	}
</script>

<svelte:head>
	<title>Restaurants - SessionPilot Admin</title>
</svelte:head>

<div class="page-header">
	<div>
		<h1 class="page-title">Restaurants</h1>
		<p class="page-sub">Every tenant on SessionPilot OPS.</p>
	</div>
	<a class="btn btn-primary" href="/admin/restaurants/new">
		<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 5v14M5 12h14" /></svg>
		Onboard a restaurant
	</a>
</div>

<div class="filters">
	<a class="btn {!data.showArchived ? 'btn-primary' : 'btn-ghost'}" href="/admin/restaurants">Active</a>
	<a class="btn {data.showArchived ? 'btn-primary' : 'btn-ghost'}" href="/admin/restaurants?view=archived">Archived</a>
</div>

{#if data.restaurants.length === 0}
	<div class="card" style="min-height: 100px; position: relative;">
		<EmptyState message={data.showArchived ? 'No archived restaurants.' : 'No restaurants yet.'} />
	</div>
{:else}
	<div style="display: flex; flex-direction: column; gap: 10px;">
		{#each data.restaurants as r (r.id)}
			<div
				class="card restaurant-row"
				role="link"
				tabindex="0"
				onclick={() => goto(`/admin/restaurants/${r.id}`)}
				onkeydown={(e) => (e.key === 'Enter' ? goto(`/admin/restaurants/${r.id}`) : null)}
			>
				<div class="card-body restaurant-row-body">
					<span class="avatar restaurant-avatar" class:locked={r.is_locked || r.archived_at}>{initialsOf(r.name)}</span>
					<div class="restaurant-main">
						<div class="restaurant-name-line">
							<a href={`/admin/restaurants/${r.id}`} class="card-title restaurant-name" onclick={(e) => e.stopPropagation()}>{r.name}</a>
							{#if r.archived_at}
								<span class="badge muted">Archived</span>
							{:else if r.is_locked}
								<span class="badge danger">Locked</span>
							{/if}
						</div>
						{#if r.legal_name && r.legal_name !== r.name}<span class="row-meta">{r.legal_name}</span>{/if}
						{#if r.address}
							<span class="row-meta location-line">
								<svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 1 1 18 0z" /><circle cx="12" cy="10" r="3" /></svg>
								{r.address}
								{#if r.google_maps_url}
									<a href={r.google_maps_url} target="_blank" rel="noreferrer" onclick={(e) => e.stopPropagation()} class="map-link">Open in Maps ↗</a>
								{/if}
							</span>
						{/if}
					</div>
					<div class="restaurant-badges">
						{#if r.country}<span class="badge muted">{r.country}</span>{/if}
						<span class="badge muted">{r.currency}</span>
						{#if r.plan_price_amount}
							<span class="badge">{formatCurrency(r.plan_price_amount, r.currency)} / {r.plan_price_period}</span>
						{:else}
							<span class="badge muted">no plan set</span>
						{/if}
					</div>
				</div>
			</div>
		{/each}
	</div>
{/if}

<style>
	.restaurant-row {
		text-decoration: none;
		color: inherit;
		display: block;
		cursor: pointer;
		transition: box-shadow var(--dur) var(--ease), border-color var(--dur) var(--ease), transform var(--dur) var(--ease);
	}

	.restaurant-row:hover {
		box-shadow: var(--shadow-sm);
		border-color: var(--border);
		transform: translateY(-1px);
	}

	.restaurant-row:focus-visible {
		outline: none;
		box-shadow: 0 0 0 3px var(--primary-ring);
	}

	.restaurant-name {
		text-decoration: none;
	}

	.restaurant-name:hover {
		text-decoration: underline;
	}

	.restaurant-row-body {
		display: flex;
		align-items: center;
		gap: 14px;
		flex-wrap: wrap;
	}

	.restaurant-avatar {
		width: 40px;
		height: 40px;
		font-size: 14px;
	}

	.restaurant-avatar.locked {
		background: #fbe9e9;
		color: var(--danger);
	}

	.restaurant-main {
		flex: 1;
		min-width: 200px;
		display: flex;
		flex-direction: column;
		gap: 2px;
	}

	.restaurant-name-line {
		display: flex;
		align-items: center;
		gap: 8px;
	}

	.restaurant-name {
		font-size: 14px;
		text-transform: none;
		color: var(--text);
		font-weight: 600;
		letter-spacing: 0;
	}

	.location-line {
		display: flex;
		align-items: center;
		gap: 4px;
	}

	.map-link {
		color: var(--primary-dark);
		text-decoration: none;
		margin-left: 4px;
	}

	.map-link:hover {
		text-decoration: underline;
	}

	.restaurant-badges {
		display: flex;
		gap: 6px;
		flex-wrap: wrap;
		align-items: center;
	}

	.filters {
		display: flex;
		gap: 8px;
		margin-bottom: 16px;
	}
</style>
