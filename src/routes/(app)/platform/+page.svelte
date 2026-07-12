<script lang="ts">
	import EmptyState from '$lib/components/EmptyState.svelte';
	import type { PageData } from './$types';

	let { data }: { data: PageData } = $props();
</script>

<svelte:head>
	<title>Platform Overview - SessionPilot OPS</title>
</svelte:head>

<div class="page-header">
	<div>
		<h1 class="page-title">Platform Overview</h1>
		<p class="page-sub">Every restaurant on SessionPilot OPS - read-only oversight across all tenants.</p>
	</div>
</div>

<div class="stat-row">
	<div class="stat-tile">
		<span class="stat-label">Restaurants</span>
		<span class="stat-number">{data.totals.restaurants}</span>
		<span class="stat-caption">on the platform</span>
	</div>
	<div class="stat-tile">
		<span class="stat-label">Branches</span>
		<span class="stat-number">{data.totals.branches}</span>
		<span class="stat-caption">across all restaurants</span>
	</div>
	<div class="stat-tile">
		<span class="stat-label">Employees</span>
		<span class="stat-number">{data.totals.employees}</span>
		<span class="stat-caption">across all restaurants</span>
	</div>
</div>

<p class="section-label" style="margin-bottom: 8px;">Restaurants</p>

{#if data.restaurants.length === 0}
	<div class="card" style="min-height: 100px; position: relative;">
		<EmptyState message="No restaurants yet." />
	</div>
{:else}
	<div style="display: flex; flex-direction: column; gap: 10px;">
		{#each data.restaurants as r (r.id)}
			<div class="card">
				<div class="card-header">
					<span class="card-title">{r.name}</span>
					<span class="row-meta">Owner: {r.ownerName}</span>
				</div>
				<div class="card-body">
					<div style="display: flex; gap: 8px; flex-wrap: wrap; margin-bottom: 10px;">
						<span class="badge muted">{r.branches.length} branch{r.branches.length === 1 ? '' : 'es'}</span>
						<span class="badge muted">{r.employeeCount} people ({r.activeCount} active)</span>
						<span class="badge {r.overdueTasks > 0 ? 'danger' : 'muted'}">{r.openTasks} open tasks{r.overdueTasks > 0 ? ` (${r.overdueTasks} overdue)` : ''}</span>
						<span class="badge muted">Since {new Date(r.createdAt).toLocaleDateString()}</span>
					</div>
					{#if r.branches.length > 0}
						<div style="display: flex; gap: 6px; flex-wrap: wrap;">
							{#each r.branches as b}
								<span class="badge">{b.name}</span>
							{/each}
						</div>
					{/if}
				</div>
			</div>
		{/each}
	</div>

	<p class="field-hint" style="margin-top: 14px;">
		This is read-only oversight - platform admins can see data across every restaurant but can't edit another
		tenant's records. To work inside a specific restaurant, sign in with an account that belongs to it.
	</p>
{/if}
