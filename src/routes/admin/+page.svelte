<script lang="ts">
	import EmptyState from '$lib/components/EmptyState.svelte';
	import { formatCurrency } from '$lib/currency';
	import RestaurantMap from './RestaurantMap.svelte';
	import type { Currency } from '$lib/types';
	import type { PageData } from './$types';

	let { data }: { data: PageData } = $props();
</script>

<svelte:head>
	<title>Super Admin - SessionPilot</title>
</svelte:head>

<div class="page-header">
	<div>
		<h1 class="page-title">Super Admin</h1>
		<p class="page-sub">Onboarding, billing and feature control across every SessionPilot restaurant.</p>
	</div>
	<a class="btn btn-primary" href="/admin/restaurants/new">
		<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 5v14M5 12h14" /></svg>
		Onboard a restaurant
	</a>
</div>

<div class="stat-row">
	<div class="stat-tile">
		<div class="stat-top">
			<span class="stat-label">Restaurants</span>
			<span class="stat-icon">
				<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 9l9-6 9 6v10a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V9z" /><path d="M9 21V12h6v9" /></svg>
			</span>
		</div>
		<span class="stat-number">{data.totals.restaurants}</span>
		<span class="stat-caption">{data.totals.active} active · {data.totals.locked} locked · {data.totals.archived} archived</span>
	</div>
	<div class="stat-tile">
		<div class="stat-top">
			<span class="stat-label">Unpaid invoices</span>
			<span class="stat-icon" class:alert={data.totals.unpaidCount > 0}>
				<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M6 2h12v20l-3-2-3 2-3-2-3 2V2z" /><path d="M9 7h6M9 11h6" /></svg>
			</span>
		</div>
		<span class="stat-number" class:alert={data.totals.unpaidCount > 0}>{data.totals.unpaidCount}</span>
		<span class="stat-caption">
			{#if data.totals.unpaidCount === 0}
				nothing outstanding
			{:else}
				{#each Object.entries(data.totals.unpaidByCurrency) as [currency, amount]}
					{formatCurrency(amount, currency as Currency)}&nbsp;
				{/each}
			{/if}
		</span>
	</div>
	<div class="stat-tile">
		<div class="stat-top">
			<span class="stat-label">Not yet invoiced</span>
			<span class="stat-icon" class:alert={data.notYetInvoicedThisMonth.length > 0}>
				<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="4" width="18" height="18" rx="2" /><path d="M16 2v4M8 2v4M3 10h18" /></svg>
			</span>
		</div>
		<span class="stat-number" class:alert={data.notYetInvoicedThisMonth.length > 0}>{data.notYetInvoicedThisMonth.length}</span>
		<span class="stat-caption">for {data.monthStart.slice(0, 7)}</span>
	</div>
</div>

<div class="page-header" style="margin-top: 4px;">
	<p class="section-label" style="margin-bottom: 0;">
		Live Map · {data.activeBranchCount} active now
		{#if data.branchesWithoutLocation > 0}
			<span style="color: var(--muted); font-weight: 400;"> · {data.branchesWithoutLocation} location{data.branchesWithoutLocation === 1 ? '' : 's'} not set</span>
		{/if}
	</p>
	<div class="map-legend">
		<span class="legend-item"><span class="legend-dot active"></span> Active now</span>
		<span class="legend-item"><span class="legend-dot"></span> No recent activity</span>
		<span class="legend-item"><span class="legend-dot locked"></span> Suspended</span>
	</div>
</div>
{#if data.mapDebug.branchesQueryError}
	<p class="field-error" style="margin-bottom: 14px;">
		Could not load branches: {data.mapDebug.branchesQueryError}
	</p>
{/if}
{#if data.mapBranches.length === 0}
	<div class="card" style="min-height: 120px; position: relative; margin-bottom: 20px;">
		<EmptyState
			message={data.mapDebug.totalBranchesFound === 0
				? 'No branches found at all across any restaurant - either none exist yet, or this admin account cannot see them.'
				: `Found ${data.mapDebug.totalBranchesFound} branch(es), but none have a location set yet. Owners can set a branch's location from Restaurant & Branches.`}
		/>
	</div>
{:else}
	<div style="margin-bottom: 20px;">
		<RestaurantMap branches={data.mapBranches} />
	</div>
{/if}

<p class="section-label" style="margin-bottom: 8px;">Needs an invoice this month</p>
<div class="card" style="position: relative;">
	{#if data.notYetInvoicedThisMonth.length === 0}
		<div style="min-height: 90px; position: relative;">
			<EmptyState message="Every billable restaurant has this month's invoice generated." />
		</div>
	{:else}
		{#each data.notYetInvoicedThisMonth as r (r.id)}
			<a href={`/admin/restaurants/${r.id}`} class="list-row needs-invoice-row">
				<span class="row-title">{r.name}</span>
				<span class="row-cta">
					Open
					<svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12h14M13 5l7 7-7 7" /></svg>
				</span>
			</a>
		{/each}
	{/if}
</div>

<style>
	.map-legend {
		display: flex;
		gap: 14px;
		flex-wrap: wrap;
	}

	.legend-item {
		display: inline-flex;
		align-items: center;
		gap: 6px;
		font-size: 12px;
		color: var(--muted);
	}

	.legend-dot {
		width: 9px;
		height: 9px;
		border-radius: 50%;
		background: var(--muted-2);
	}

	.legend-dot.active {
		background: var(--success);
	}

	.legend-dot.locked {
		background: var(--danger);
	}

	.needs-invoice-row {
		text-decoration: none;
		color: inherit;
		transition: background var(--dur) var(--ease);
	}

	.needs-invoice-row:hover {
		background: var(--surface-2);
	}

	.row-cta {
		display: inline-flex;
		align-items: center;
		gap: 4px;
		font-size: 12px;
		color: var(--muted);
	}
</style>
