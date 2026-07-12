<script lang="ts">
	import { enhance } from '$app/forms';
	import type { ActionData, PageData } from './$types';

	let { data, form }: { data: PageData; form: ActionData } = $props();

	const WEEKDAY_LABELS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

	function todayStr() {
		return new Date().toISOString().slice(0, 10);
	}

	function inNDaysStr(n: number) {
		const d = new Date();
		d.setDate(d.getDate() + n);
		return d.toISOString().slice(0, 10);
	}

	let recurrenceLabel = $derived(
		!data.checklist.recurrence_days || data.checklist.recurrence_days.length === 0
			? 'Every day'
			: data.checklist.recurrence_days.map((d: number) => WEEKDAY_LABELS[d]).join(', ')
	);
</script>

<svelte:head>
	<title>{data.checklist.title} - SessionPilot OPS</title>
</svelte:head>

<a href="/checklists" class="back-link">&larr; Back to checklists</a>

<h1 class="page-title" style="margin-bottom: 4px;">{data.checklist.title}</h1>
<p style="font-size: 12px; color: var(--muted); margin-bottom: 16px;">
	{data.checklist.type.replace('_', ' ')} · {data.checklist.branches?.name}
	{#if data.checklist.is_recurring}
		· <span class="badge muted">Routine</span> · repeats {recurrenceLabel}
		{#if data.checklist.default_due_time} · due {data.checklist.default_due_time.slice(0, 5)}{/if}
	{:else}
		· <span class="badge muted">One-time</span>
	{/if}
</p>

{#if form?.error}
	<p class="field-error" style="margin-bottom: 14px;">{form.error}</p>
{/if}

<div class="card" style="margin-bottom: 20px;">
	<div class="card-header"><span class="card-title">Items</span></div>
	<div class="card-body">
		<ol style="margin: 0; padding-left: 18px; display: flex; flex-direction: column; gap: 6px;">
			{#each data.checklist.checklist_items as item}
				<li style="font-size: 13px;">{item.label} <span class="badge muted" style="margin-left: 6px;">{item.item_type.replace('_', ' ')}</span></li>
			{/each}
		</ol>
	</div>
</div>

{#if data.canManage && data.checklist.is_recurring}
	<div class="card">
		<div class="card-header"><span class="card-title">Generate Runs</span></div>
		<div class="card-body">
			{#if form?.generated !== undefined}
				<div class="badge success" style="display: inline-flex; margin-bottom: 10px;">Generated {form.generated} new run{form.generated === 1 ? '' : 's'}.</div>
			{/if}
			<form method="POST" action="?/generateRuns" use:enhance>
				<div style="display: flex; gap: 10px;">
					<div class="field" style="flex: 1;">
						<label class="field-label" for="startDate">From</label>
						<input class="field-input" type="date" id="startDate" name="startDate" value={todayStr()} required />
					</div>
					<div class="field" style="flex: 1;">
						<label class="field-label" for="endDate">To</label>
						<input class="field-input" type="date" id="endDate" name="endDate" value={inNDaysStr(14)} required />
					</div>
				</div>
				<span class="field-hint">Creates one run per matching day in range; already-generated days are skipped.</span>
				<button class="btn btn-primary" style="margin-top: 10px;" type="submit">Generate runs</button>
			</form>
		</div>
	</div>
{:else if data.canManage}
	<div class="card">
		<div class="card-header"><span class="card-title">Assign Run</span></div>
		<div class="card-body">
			<form method="POST" action="?/assignRun" use:enhance>
				<input type="hidden" name="branchId" value={data.checklist.branch_id} />
				<div style="display: flex; gap: 10px;">
					<div class="field" style="flex: 1;">
						<label class="field-label" for="assignedTo">Assign to</label>
						<select class="field-select" id="assignedTo" name="assignedTo">
							<option value="">Unassigned</option>
							{#each data.employees as e}
								<option value={e.id}>{e.full_name}</option>
							{/each}
						</select>
					</div>
					<div class="field" style="flex: 1;">
						<label class="field-label" for="dueAt">Due</label>
						<input class="field-input" type="datetime-local" id="dueAt" name="dueAt" />
					</div>
				</div>
				<button class="btn btn-primary" style="margin-top: 10px;" type="submit">Assign run</button>
			</form>
		</div>
	</div>
{/if}
