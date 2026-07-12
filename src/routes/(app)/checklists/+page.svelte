<script lang="ts">
	import EmptyState from '$lib/components/EmptyState.svelte';
	import type { PageData } from './$types';

	let { data }: { data: PageData } = $props();

	let search = $state('');

	const TABS = [
		{ key: 'today', label: 'Today' },
		{ key: 'recurring', label: 'Recurring' },
		{ key: 'upcoming', label: 'Upcoming' },
		{ key: 'completed', label: 'Completed' },
		{ key: 'browse', label: 'Browse' }
	] as const;

	let activeTab = $state<(typeof TABS)[number]['key']>('today');

	function statusVariant(status: string) {
		if (status === 'completed') return 'success';
		if (status === 'overdue') return 'danger';
		return 'muted';
	}

	function matchesSearch(run: { checklists?: { title?: string } | null; profiles?: { full_name?: string } | null }, q: string) {
		if (!q) return true;
		const haystack = `${run.checklists?.title ?? ''} ${run.profiles?.full_name ?? ''}`.toLowerCase();
		return haystack.includes(q);
	}

	let todayRuns = $derived([...data.overdueRuns, ...data.dueTodayRuns]);

	let q = $derived(search.trim().toLowerCase());
	let filteredToday = $derived(todayRuns.filter((r) => matchesSearch(r, q)));
	let filteredRecurring = $derived(data.upcomingRoutineRuns.filter((r) => matchesSearch(r, q)));
	let filteredUpcoming = $derived(data.otherUpcomingRuns.filter((r) => matchesSearch(r, q)));
	let filteredCompleted = $derived(data.completedRuns.filter((r) => matchesSearch(r, q)));

	let flatChecklists = $derived(
		data.branches.flatMap((branch) =>
			[...branch.routines, ...branch.oneTime].map((c: any) => ({ ...c, branchName: branch.name }))
		)
	);
	let filteredChecklists = $derived(
		flatChecklists.filter((c) => !q || `${c.title} ${c.branchName}`.toLowerCase().includes(q))
	);

	let counts = $derived({
		today: todayRuns.length,
		recurring: data.upcomingRoutineRuns.length,
		upcoming: data.otherUpcomingRuns.length,
		completed: data.completedTotal,
		browse: flatChecklists.length
	});

	let searchPlaceholder = $derived(
		activeTab === 'browse' ? 'Search checklists...' : 'Search by checklist or person...'
	);
</script>

{#snippet runRow(run: any)}
	<a href={`/checklists/runs/${run.id}`} class="card" style="text-decoration: none; color: inherit;">
		<div class="card-body" style="display: flex; justify-content: space-between; align-items: center; flex-wrap: wrap; gap: 8px;">
			<div>
				<p style="font-size: 13px; font-weight: 500;">
					{run.checklists?.title}
					{#if run.checklists?.is_recurring}<span class="badge muted" style="margin-left: 6px; font-size: 10px;">Routine</span>{/if}
				</p>
				<p style="font-size: 11px; color: var(--muted); margin-top: 2px;">
					{run.profiles?.full_name ?? 'Unassigned'}
					{#if run.due_at} · due {new Date(run.due_at).toLocaleString()}{/if}
				</p>
			</div>
			<span class="badge {statusVariant(run.status)}">{run.status}</span>
		</div>
	</a>
{/snippet}

<svelte:head>
	<title>Checklists - SessionPilot OPS</title>
</svelte:head>

<div class="page-header">
	<div>
		<h1 class="page-title">Checklists</h1>
		<p class="page-sub">Daily routines and one-time checklists, organised by branch.</p>
	</div>
	{#if data.canManage}
		<a class="btn btn-primary" href="/checklists/new">+ New checklist</a>
	{/if}
</div>

<div class="tab-bar">
	{#each TABS as tab (tab.key)}
		<button class="tab-btn" class:active={activeTab === tab.key} onclick={() => (activeTab = tab.key)}>
			{tab.label}
			<span class="tab-count">{counts[tab.key]}</span>
		</button>
	{/each}
</div>

<div class="search-row">
	<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
		<circle cx="11" cy="11" r="8" /><path d="M21 21l-4.35-4.35" />
	</svg>
	<input class="search-input" bind:value={search} placeholder={searchPlaceholder} />
	{#if search}
		<button class="search-clear" onclick={() => (search = '')} aria-label="Clear search">
			<svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"><path d="M18 6L6 18M6 6l12 12" /></svg>
		</button>
	{/if}
</div>

{#if activeTab === 'today'}
	<div class="run-list">
		{#each filteredToday as run (run.id)}
			{@render runRow(run)}
		{:else}
			<div class="card" style="min-height: 90px; position: relative;">
				<EmptyState message={q ? 'No matches.' : 'Nothing due today. 🎉'} />
			</div>
		{/each}
	</div>
{:else if activeTab === 'recurring'}
	<div class="run-list">
		{#each filteredRecurring as run (run.id)}
			{@render runRow(run)}
		{:else}
			<div class="card" style="min-height: 90px; position: relative;">
				<EmptyState message={q ? 'No matches.' : 'No upcoming routine runs scheduled.'} />
			</div>
		{/each}
	</div>
{:else if activeTab === 'upcoming'}
	<div class="run-list">
		{#each filteredUpcoming as run (run.id)}
			{@render runRow(run)}
		{:else}
			<div class="card" style="min-height: 90px; position: relative;">
				<EmptyState message={q ? 'No matches.' : 'Nothing else upcoming.'} />
			</div>
		{/each}
	</div>
{:else if activeTab === 'completed'}
	{#if data.completedTotal > data.completedRuns.length}
		<p class="field-hint" style="margin-bottom: 8px;">Showing the {data.completedRuns.length} most recent of {data.completedTotal} completed runs.</p>
	{/if}
	<div class="run-list">
		{#each filteredCompleted as run (run.id)}
			{@render runRow(run)}
		{:else}
			<div class="card" style="min-height: 90px; position: relative;">
				<EmptyState message={q ? 'No matches.' : 'No completed runs yet.'} />
			</div>
		{/each}
	</div>
{:else if activeTab === 'browse'}
	{#if filteredChecklists.length === 0}
		<div class="card" style="min-height: 90px; position: relative;">
			<EmptyState message={q ? 'No matches.' : 'No checklists yet.'} />
		</div>
	{:else}
		<div class="run-list">
			{#each filteredChecklists as checklist (checklist.id)}
				<a href={`/checklists/${checklist.id}`} class="card" style="text-decoration: none; color: inherit;">
					<div class="card-body" style="display: flex; justify-content: space-between; align-items: center; flex-wrap: wrap; gap: 8px;">
						<div>
							<p style="font-size: 13px; font-weight: 500;">{checklist.title}</p>
							<p style="font-size: 11px; color: var(--muted); margin-top: 2px;">
								{checklist.branchName} · {checklist.type.replace('_', ' ')} · {checklist.checklist_items?.length ?? 0} items
							</p>
						</div>
						<span class="badge muted">{checklist.is_recurring ? 'Routine' : 'One-time'}</span>
					</div>
				</a>
			{/each}
		</div>
	{/if}
{/if}

<style>
	.tab-bar {
		display: flex;
		gap: 4px;
		border-bottom: 1px solid var(--border-2);
		margin-bottom: 16px;
		overflow-x: auto;
	}

	.tab-btn {
		display: flex;
		align-items: center;
		gap: 6px;
		background: none;
		border: none;
		border-bottom: 2px solid transparent;
		padding: 8px 4px 10px;
		margin-right: 18px;
		font-size: 13px;
		font-weight: 500;
		color: var(--muted);
		cursor: pointer;
		white-space: nowrap;
		touch-action: manipulation;
		transition: color var(--dur) var(--ease), border-color var(--dur) var(--ease);
	}

	.tab-btn:hover {
		color: var(--text);
	}

	.tab-btn.active {
		color: var(--primary-dark);
		border-bottom-color: var(--primary-dark);
	}

	.tab-count {
		font-size: 10.5px;
		font-weight: 700;
		color: var(--muted-2);
		background: var(--surface-2);
		border-radius: 999px;
		padding: 1px 6px;
	}

	.tab-btn.active .tab-count {
		color: var(--primary-dark);
		background: var(--primary-soft);
	}

	.search-row {
		display: flex;
		align-items: center;
		gap: 8px;
		background: var(--surface-2);
		border: 1px solid var(--border);
		border-radius: var(--radius-sm);
		padding: 0 10px;
		height: 34px;
		margin-bottom: 16px;
		max-width: 380px;
		color: var(--muted-2);
	}

	.search-input {
		flex: 1;
		background: none;
		border: none;
		outline: none;
		font-size: 13px;
		color: var(--text);
		height: 100%;
	}

	.search-clear {
		background: none;
		border: none;
		cursor: pointer;
		color: var(--muted-2);
		display: flex;
		align-items: center;
	}

	.search-clear:hover {
		color: var(--text);
	}

	.run-list {
		display: flex;
		flex-direction: column;
		gap: 6px;
	}
</style>
