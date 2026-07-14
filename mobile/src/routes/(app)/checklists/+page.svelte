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

<div class="screen">
	<h1>Checklists & Routines</h1>

	{#if loading}
		<p class="muted">Loading…</p>
	{:else if data}
		{#if data.overdueRuns.length > 0}
			<section>
				<h2>Overdue</h2>
				<ul class="list">
					{#each data.overdueRuns as run (run.id)}
						<li>
							<a class="card overdue" href={`/checklists/${run.id}`}>
								<strong>{title(run.checklists)}</strong>
								<span class="muted">{dueLabel(run.due_at)}</span>
							</a>
						</li>
					{/each}
				</ul>
			</section>
		{/if}

		<section>
			<h2>Due today</h2>
			{#if data.dueTodayRuns.length === 0}
				<p class="muted">Nothing due today.</p>
			{:else}
				<ul class="list">
					{#each data.dueTodayRuns as run (run.id)}
						<li>
							<a class="card" href={`/checklists/${run.id}`}>
								<strong>{title(run.checklists)}</strong>
								<span class="muted">{dueLabel(run.due_at)}</span>
							</a>
						</li>
					{/each}
				</ul>
			{/if}
		</section>

		{#if data.upcomingRuns.length > 0}
			<section>
				<h2>Upcoming</h2>
				<ul class="list">
					{#each data.upcomingRuns as run (run.id)}
						<li>
							<a class="card" href={`/checklists/${run.id}`}>
								<strong>{title(run.checklists)}</strong>
								<span class="muted">{dueLabel(run.due_at)}</span>
							</a>
						</li>
					{/each}
				</ul>
			</section>
		{/if}

		{#if data.completedRuns.length > 0}
			<section>
				<h2>Recently completed</h2>
				<ul class="list">
					{#each data.completedRuns as run (run.id)}
						<li class="card done">
							<strong>{title(run.checklists)}</strong>
							<span class="muted">Completed</span>
						</li>
					{/each}
				</ul>
			</section>
		{/if}
	{/if}
</div>

<style>
	.screen {
		display: flex;
		flex-direction: column;
		gap: 20px;
	}
	h1 {
		font-size: 20px;
		margin: 0;
	}
	h2 {
		font-size: 14px;
		margin: 0 0 8px;
		color: var(--text-2, #444);
	}
	.list {
		list-style: none;
		margin: 0;
		padding: 0;
		display: flex;
		flex-direction: column;
		gap: 8px;
	}
	.card {
		background: var(--surface, #fff);
		border: 1px solid var(--border, #eee);
		border-radius: var(--radius-sm, 10px);
		padding: 14px;
		display: flex;
		flex-direction: column;
		gap: 4px;
		text-decoration: none;
		color: var(--text, #111);
	}
	.card.overdue {
		border-color: var(--danger, #c0392b);
	}
	.card.done {
		opacity: 0.7;
	}
	.muted {
		color: var(--muted-2, #888);
		font-size: 13px;
	}
</style>
