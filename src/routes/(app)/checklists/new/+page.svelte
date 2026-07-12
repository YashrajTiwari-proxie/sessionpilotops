<script lang="ts">
	import { enhance } from '$app/forms';
	import type { ActionData, PageData } from './$types';

	let { data, form }: { data: PageData; form: ActionData } = $props();

	const TYPES = ['opening', 'closing', 'kitchen', 'bar', 'cleaning', 'bathroom', 'dining_area', 'delivery_area', 'custom'];
	const ITEM_TYPES = ['yes_no', 'pass_fail', 'number', 'temperature', 'text', 'image', 'video', 'signature'];
	const WEEKDAYS = [
		{ value: 0, label: 'Sun' },
		{ value: 1, label: 'Mon' },
		{ value: 2, label: 'Tue' },
		{ value: 3, label: 'Wed' },
		{ value: 4, label: 'Thu' },
		{ value: 5, label: 'Fri' },
		{ value: 6, label: 'Sat' }
	];

	let isRecurring = $state(true);
	let recurrenceDays = $state<number[]>([]);

	let items = $state<{ mode: 'new' | 'existing'; taskTemplateId: string; label: string; item_type: string }[]>([
		{ mode: 'new', taskTemplateId: '', label: '', item_type: 'yes_no' }
	]);
	let itemsJson = $derived(JSON.stringify(items));

	function addItem() {
		items = [...items, { mode: 'new', taskTemplateId: '', label: '', item_type: 'yes_no' }];
	}

	function removeItem(index: number) {
		items = items.filter((_, i) => i !== index);
	}

	function toggleDay(day: number) {
		recurrenceDays = recurrenceDays.includes(day) ? recurrenceDays.filter((d) => d !== day) : [...recurrenceDays, day];
	}

	function onTemplateChange(index: number, templateId: string) {
		const item = items[index];
		if (!templateId) {
			item.mode = 'new';
			item.taskTemplateId = '';
			return;
		}
		const template = data.taskTemplates.find((t) => t.id === templateId);
		item.mode = 'existing';
		item.taskTemplateId = templateId;
		if (template) item.label = template.title;
	}
</script>

<svelte:head>
	<title>New Checklist - SessionPilot OPS</title>
</svelte:head>

<a href="/checklists" class="back-link">&larr; Back to checklists</a>

<h1 class="page-title" style="margin-bottom: 20px;">New Checklist</h1>

{#if form?.error}
	<p class="field-error" style="margin-bottom: 14px;">{form.error}</p>
{/if}

<div class="card" style="max-width: 640px; margin: 0 auto;">
	<div class="card-body">
		<form method="POST" use:enhance>
			<div class="field">
				<label class="field-label" for="title">Title</label>
				<input class="field-input" id="title" name="title" placeholder="e.g. Kitchen Opening Checklist" required />
			</div>
			<div style="display: flex; gap: 10px;">
				<div class="field" style="flex: 1;">
					<label class="field-label" for="type">Type</label>
					<select class="field-select" id="type" name="type">
						{#each TYPES as t}
							<option value={t}>{t.replace('_', ' ')}</option>
						{/each}
					</select>
				</div>
				<div class="field" style="flex: 1;">
					<label class="field-label" for="branchId">Branch</label>
					<select class="field-select" id="branchId" name="branchId" required>
						<option value="">Select branch</option>
						{#each data.branches as b}
							<option value={b.id}>{b.name}</option>
						{/each}
					</select>
				</div>
			</div>

			<div class="field" style="flex-direction: row; align-items: center; gap: 8px; margin-top: 13px;">
				<input type="checkbox" id="isRecurring" name="isRecurring" bind:checked={isRecurring} />
				<label class="field-label" for="isRecurring" style="margin: 0;">Recurring routine (unchecked = one-time checklist)</label>
			</div>

			{#if isRecurring}
				<div class="field">
					<label class="field-label" for="day-0">Repeats on (leave all unchecked for every day)</label>
					<div style="display: flex; gap: 10px; flex-wrap: wrap;">
						{#each WEEKDAYS as day}
							<label style="display: flex; align-items: center; gap: 4px; font-size: 12px;">
								<input
									type="checkbox"
									id={`day-${day.value}`}
									checked={recurrenceDays.includes(day.value)}
									onchange={() => toggleDay(day.value)}
								/>
								{day.label}
							</label>
						{/each}
					</div>
					{#each recurrenceDays as d}
						<input type="hidden" name="recurrenceDays" value={d} />
					{/each}
				</div>
				<div class="field">
					<label class="field-label" for="defaultDueTime">Due time each day</label>
					<input class="field-input" type="time" id="defaultDueTime" name="defaultDueTime" />
				</div>
			{/if}

			<p class="section-label" style="margin: 16px 0 8px;">Items (each item is a reusable task)</p>
			<div style="display: flex; flex-direction: column; gap: 8px;">
				{#each items as item, i}
					<div class="card" style="border: 1px solid var(--border-2);">
						<div class="card-body" style="display: flex; flex-direction: column; gap: 8px;">
							<div class="field">
								<label class="field-label" for={`item-template-${i}`}>Task</label>
								<select
									class="field-select"
									id={`item-template-${i}`}
									value={item.taskTemplateId}
									onchange={(e) => onTemplateChange(i, (e.target as HTMLSelectElement).value)}
								>
									<option value="">+ New task</option>
									{#each data.taskTemplates as t}
										<option value={t.id}>{t.title}</option>
									{/each}
								</select>
							</div>
							<div style="display: flex; gap: 8px; align-items: flex-end;">
								<div class="field" style="flex: 1;">
									<label class="field-label" for={`item-label-${i}`}>Label</label>
									<input class="field-input" id={`item-label-${i}`} bind:value={item.label} placeholder="e.g. Check walk-in fridge temp" />
								</div>
								<div class="field">
									<label class="field-label" for={`item-type-${i}`}>Response type</label>
									<select class="field-select" id={`item-type-${i}`} bind:value={item.item_type}>
										{#each ITEM_TYPES as t}
											<option value={t}>{t.replace('_', ' ')}</option>
										{/each}
									</select>
								</div>
								<button class="btn btn-ghost icon-btn" type="button" title="Remove" onclick={() => removeItem(i)}>
									<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M18 6L6 18M6 6l12 12" /></svg>
								</button>
							</div>
						</div>
					</div>
				{/each}
			</div>
			<button class="btn btn-ghost" style="margin-top: 8px;" type="button" onclick={addItem}>+ Add item</button>

			<input type="hidden" name="itemsJson" value={itemsJson} />

			<button class="btn btn-primary" style="margin-top: 16px;" type="submit">Create checklist</button>
		</form>
	</div>
</div>
