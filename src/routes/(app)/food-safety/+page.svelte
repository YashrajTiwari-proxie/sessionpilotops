<script lang="ts">
	import { enhance } from '$app/forms';
	import EmptyState from '$lib/components/EmptyState.svelte';
	import Modal from '$lib/components/Modal.svelte';
	import type { ActionData, PageData } from './$types';

	let { data, form }: { data: PageData; form: ActionData } = $props();

	const AREAS = ['freezer', 'fridge', 'cooked_food', 'oil'];
	let showForm = $state(false);
</script>

<svelte:head>
	<title>Food Safety - SessionPilot OPS</title>
</svelte:head>

<div class="page-header">
	<div>
		<h1 class="page-title">Food Safety</h1>
		<p class="page-sub">Log temperatures and keep every reading within safe limits.</p>
	</div>
	<button class="btn btn-primary" onclick={() => (showForm = true)}>+ Log temperature</button>
</div>

{#if form?.error}
	<p class="field-error" style="margin-bottom: 14px;">{form.error}</p>
{/if}

<Modal open={showForm} title="Log Temperature" onClose={() => (showForm = false)}>
	<form
		method="POST"
		action="?/logTemperature"
		use:enhance={() => {
			return async ({ update }) => {
				await update();
				showForm = false;
			};
		}}
	>
		<div style="display: flex; gap: 10px;">
			<div class="field" style="flex: 1;">
				<label class="field-label" for="branchId">Branch</label>
				<select class="field-select" id="branchId" name="branchId" required>
					<option value="">Select branch</option>
					{#each data.branches as b}
						<option value={b.id}>{b.name}</option>
					{/each}
				</select>
			</div>
			<div class="field" style="flex: 1;">
				<label class="field-label" for="area">Area</label>
				<select class="field-select" id="area" name="area">
					{#each AREAS as a}
						<option value={a}>{a.replace('_', ' ')}</option>
					{/each}
				</select>
			</div>
		</div>
		<div class="field">
			<label class="field-label" for="valueC">Temperature (°C)</label>
			<input class="field-input" type="number" step="0.1" id="valueC" name="valueC" required />
		</div>
		<button class="btn btn-primary" style="margin-top: 10px;" type="submit">Log reading</button>
	</form>
</Modal>

<p class="section-label" style="margin-bottom: 8px;">Recent Readings</p>
{#if data.logs.length === 0}
	<div class="card" style="min-height: 100px; position: relative;">
		<EmptyState message="No temperature logs yet." />
	</div>
{:else}
	<div style="display: flex; flex-direction: column; gap: 6px;">
		{#each data.logs as log (log.id)}
			<div class="card">
				<div class="card-body" style="display: flex; justify-content: space-between; align-items: center;">
					<div>
						<p style="font-size: 13px; font-weight: 500;">{log.area.replace('_', ' ')}: {log.value_c}°C</p>
						<p style="font-size: 11px; color: var(--muted);">
							<a href={`/employees/${log.recorded_by}`} style="color: inherit;">{log.profiles?.full_name}</a> · {new Date(log.created_at).toLocaleString()}
						</p>
					</div>
					{#if log.is_critical}
						<span class="badge danger">Critical</span>
					{:else}
						<span class="badge success">Normal</span>
					{/if}
				</div>
			</div>
		{/each}
	</div>
{/if}
