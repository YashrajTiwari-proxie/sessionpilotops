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

<div class="page-header">
	<div>
		<h1 class="page-title">Food Safety</h1>
	</div>
</div>

<form class="card" onsubmit={submit}>
	<div class="card-body">
		{#if branches.length > 1}
			<div class="field">
				<label class="field-label" for="branch">Branch</label>
				<select class="field-select" id="branch" bind:value={branchId}>
					{#each branches as b (b.id)}
						<option value={b.id}>{b.name}</option>
					{/each}
				</select>
			</div>
		{/if}
		<div class="field">
			<label class="field-label" for="area">Area</label>
			<select class="field-select" id="area" bind:value={area}>
				{#each AREAS as a (a.value)}
					<option value={a.value}>{a.label}</option>
				{/each}
			</select>
		</div>
		<div class="field">
			<label class="field-label" for="valueC">Temperature (°C)</label>
			<input class="field-input" id="valueC" type="number" step="0.1" bind:value={valueC} required />
		</div>
		{#if error}<p class="field-error" style="margin-top: 4px;">{error}</p>{/if}
		<button class="btn btn-primary full-width" style="margin-top: 4px;" type="submit" disabled={submitting}>
			{submitting ? 'Logging…' : 'Log temperature'}
		</button>
	</div>
</form>

<div class="card" style="margin-top: 20px;">
	<div class="card-header"><span class="card-title">Recent Logs</span></div>
	<div class="card-body" style="padding: 0;">
		{#if loading}
			<p class="empty-state">Loading…</p>
		{:else if logs.length === 0}
			<p class="empty-state">No logs yet.</p>
		{:else}
			{#each logs as log (log.id)}
				<div class="list-row">
					<div>
						<p class="row-title" style="text-transform: capitalize;">{log.area.replace('_', ' ')}</p>
						<p class="row-meta">{authorName(log.profiles)} · {new Date(log.created_at).toLocaleString([], { dateStyle: 'short', timeStyle: 'short' })}</p>
					</div>
					<span class="badge {log.is_critical ? 'danger' : 'muted'}">{log.value_c}°C</span>
				</div>
			{/each}
		{/if}
	</div>
</div>
