<script lang="ts">
	import { api } from '$lib/api';

	type Log = {
		id: string;
		area: string;
		value_c: number;
		is_critical: boolean;
		created_at: string;
		profiles: { full_name: string } | { full_name: string }[] | null;
	};

	type Branch = { id: string; name: string };

	const AREAS = [
		{ value: 'freezer', label: 'Freezer' },
		{ value: 'fridge', label: 'Fridge' },
		{ value: 'cooked_food', label: 'Cooked food' },
		{ value: 'oil', label: 'Oil' }
	];

	let logs = $state<Log[]>([]);
	let branches = $state<Branch[]>([]);
	let loading = $state(true);
	let branchId = $state('');
	let area = $state('fridge');
	let valueC = $state('');
	let error = $state<string | null>(null);
	let submitting = $state(false);

	async function load() {
		loading = true;
		try {
			const data = await api.get<{ logs: Log[]; branches: Branch[] }>('/api/mobile/food-safety');
			logs = data.logs;
			branches = data.branches;
			if (!branchId && branches.length > 0) branchId = branches[0].id;
		} finally {
			loading = false;
		}
	}

	$effect(() => {
		load();
	});

	function authorName(profiles: Log['profiles']) {
		const p = Array.isArray(profiles) ? profiles[0] : profiles;
		return p?.full_name ?? 'Someone';
	}

	async function submit(event: SubmitEvent) {
		event.preventDefault();
		error = null;
		const parsed = Number(valueC);
		if (!branchId || Number.isNaN(parsed)) {
			error = 'All fields are required.';
			return;
		}
		submitting = true;
		try {
			await api.post('/api/mobile/food-safety', { branchId, area, valueC: parsed });
			valueC = '';
			await load();
		} catch (err) {
			error = err instanceof Error ? err.message : 'Something went wrong.';
		} finally {
			submitting = false;
		}
	}
</script>

<div class="screen">
	<h1>Food Safety</h1>

	<form class="card" onsubmit={submit}>
		{#if branches.length > 1}
			<label>
				Branch
				<select bind:value={branchId}>
					{#each branches as b (b.id)}
						<option value={b.id}>{b.name}</option>
					{/each}
				</select>
			</label>
		{/if}
		<label>
			Area
			<select bind:value={area}>
				{#each AREAS as a (a.value)}
					<option value={a.value}>{a.label}</option>
				{/each}
			</select>
		</label>
		<label>
			Temperature (°C)
			<input type="number" step="0.1" bind:value={valueC} required />
		</label>
		{#if error}<p class="error">{error}</p>{/if}
		<button class="btn primary" type="submit" disabled={submitting}>{submitting ? 'Logging…' : 'Log temperature'}</button>
	</form>

	<section>
		<h2>Recent logs</h2>
		{#if loading}
			<p class="muted">Loading…</p>
		{:else if logs.length === 0}
			<p class="muted">No logs yet.</p>
		{:else}
			<ul class="list">
				{#each logs as log (log.id)}
					<li class="card row">
						<div>
							<strong>{log.area.replace('_', ' ')}</strong>
							<span class="muted">{authorName(log.profiles)} · {new Date(log.created_at).toLocaleString([], { dateStyle: 'short', timeStyle: 'short' })}</span>
						</div>
						<span class:critical={log.is_critical}>{log.value_c}°C</span>
					</li>
				{/each}
			</ul>
		{/if}
	</section>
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
	.card {
		background: var(--surface, #fff);
		border: 1px solid var(--border, #eee);
		border-radius: var(--radius-sm, 10px);
		padding: 14px;
		display: flex;
		flex-direction: column;
		gap: 12px;
	}
	.card.row {
		flex-direction: row;
		align-items: center;
		justify-content: space-between;
	}
	.list {
		list-style: none;
		margin: 0;
		padding: 0;
		display: flex;
		flex-direction: column;
		gap: 8px;
	}
	label {
		display: flex;
		flex-direction: column;
		gap: 6px;
		font-size: 13px;
		font-weight: 500;
		color: var(--text-2, #444);
	}
	input,
	select {
		padding: 10px 12px;
		border-radius: var(--radius-sm, 8px);
		border: 1px solid var(--border, #ddd);
		font-size: 14px;
		background: var(--surface, #fff);
	}
	.muted {
		color: var(--muted-2, #888);
		font-size: 13px;
		margin: 0;
	}
	.error {
		color: var(--danger, #c0392b);
		font-size: 13px;
		margin: 0;
	}
	.critical {
		color: var(--danger, #c0392b);
		font-weight: 700;
	}
	.btn {
		padding: 12px;
		border-radius: var(--radius-sm, 8px);
		border: none;
		font-size: 14px;
		font-weight: 600;
	}
	.btn.primary {
		background: var(--primary, #111);
		color: #fff;
	}
	.btn:disabled {
		opacity: 0.6;
	}
</style>
