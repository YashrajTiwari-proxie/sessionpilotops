<script lang="ts">
	import { api } from '$lib/api';

	type Run = { id: string; due_at: string | null; status: string; checklists: { title: string } | { title: string }[] | null };

	type RunsData = {
		overdueRuns: Run[];
		dueTodayRuns: Run[];
		upcomingRuns: Run[];
		completedRuns: Run[];
	};

	let data = $state<RunsData | null>(null);
	let loading = $state(true);

	async function load() {
		loading = true;
		try {
			data = await api.get<RunsData>('/api/mobile/checklists');
		} finally {
			loading = false;
		}
	}

	$effect(() => {
		load();
	});

	function title(checklists: Run['checklists']) {
		const c = Array.isArray(checklists) ? checklists[0] : checklists;
		return c?.title ?? 'Checklist';
	}

	function dueLabel(dueAt: string | null) {
		if (!dueAt) return 'No due time';
		return new Date(dueAt).toLocaleString([], { dateStyle: 'short', timeStyle: 'short' });
	}
</script>

<div class="page-header">
	<div>
		<h1 class="page-title">Checklists & Routines</h1>
	</div>
</div>

{#if loading}
	<p class="empty-state">Loading…</p>
{:else if data}
	{#if data.overdueRuns.length > 0}
		<div class="card overdue-card" style="margin-bottom: 14px;">
			<div class="card-header"><span class="card-title">Overdue</span></div>
			<div class="card-body" style="padding: 0;">
				{#each data.overdueRuns as run (run.id)}
					<a class="list-row" style="text-decoration: none; color: inherit;" href={`/checklists/${run.id}`}>
						<div>
							<p class="row-title">{title(run.checklists)}</p>
							<p class="row-meta">{dueLabel(run.due_at)}</p>
						</div>
						<span class="badge danger">Overdue</span>
					</a>
				{/each}
			</div>
		</div>
	{/if}

	<div class="card" style="margin-bottom: 14px;">
		<div class="card-header"><span class="card-title">Due Today</span></div>
		<div class="card-body" style="padding: 0;">
			{#if data.dueTodayRuns.length === 0}
				<p class="empty-state">Nothing due today.</p>
			{:else}
				{#each data.dueTodayRuns as run (run.id)}
					<a class="list-row" style="text-decoration: none; color: inherit;" href={`/checklists/${run.id}`}>
						<div>
							<p class="row-title">{title(run.checklists)}</p>
							<p class="row-meta">{dueLabel(run.due_at)}</p>
						</div>
					</a>
				{/each}
			{/if}
		</div>
	</div>

	{#if data.upcomingRuns.length > 0}
		<div class="card" style="margin-bottom: 14px;">
			<div class="card-header"><span class="card-title">Upcoming</span></div>
			<div class="card-body" style="padding: 0;">
				{#each data.upcomingRuns as run (run.id)}
					<a class="list-row" style="text-decoration: none; color: inherit;" href={`/checklists/${run.id}`}>
						<div>
							<p class="row-title">{title(run.checklists)}</p>
							<p class="row-meta">{dueLabel(run.due_at)}</p>
						</div>
					</a>
				{/each}
			</div>
		</div>
	{/if}

	{#if data.completedRuns.length > 0}
		<div class="card">
			<div class="card-header"><span class="card-title">Recently Completed</span></div>
			<div class="card-body" style="padding: 0;">
				{#each data.completedRuns as run (run.id)}
					<div class="list-row" style="opacity: 0.7;">
						<p class="row-title">{title(run.checklists)}</p>
						<span class="badge success">Done</span>
					</div>
				{/each}
			</div>
		</div>
	{/if}
{/if}

<style>
	.overdue-card {
		border-color: var(--danger);
	}
</style>
