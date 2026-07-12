<script lang="ts">
	import { enhance } from '$app/forms';
	import type { ActionData, PageData } from './$types';

	let { data, form }: { data: PageData; form: ActionData } = $props();

	function existingValue(itemId: string) {
		return data.responses.find((r) => r.item_id === itemId)?.value_json?.value ?? '';
	}
</script>

<svelte:head>
	<title>{data.run.checklists.title} - SessionPilot OPS</title>
</svelte:head>

<a href="/checklists" class="back-link">&larr; Back to checklists</a>

<h1 class="page-title" style="margin-bottom: 4px;">{data.run.checklists.title}</h1>
<p style="font-size: 12px; color: var(--muted); margin-bottom: 16px;">
	{data.run.checklists.branches?.name} · assigned to
	{#if data.run.assigned_to}<a href={`/employees/${data.run.assigned_to}`} style="color: var(--primary-dark);">{data.run.profiles?.full_name}</a>{:else}Unassigned{/if}
	{#if data.run.due_at} · due {new Date(data.run.due_at).toLocaleString()}{/if}
	· <span class="badge muted">{data.run.status}</span>
</p>

{#if form?.error}
	<p class="field-error" style="margin-bottom: 14px;">{form.error}</p>
{/if}

<div class="card" style="max-width: 640px; margin: 0 auto;">
	<div class="card-body">
		<form method="POST" action="?/submitRun" enctype="multipart/form-data" use:enhance>
			{#each data.run.checklists.checklist_items as item (item.id)}
				<div class="field">
					<label class="field-label" for={`item_${item.id}`}>{item.label}</label>
					{#if item.item_type === 'yes_no'}
						<select class="field-select" id={`item_${item.id}`} name={`item_${item.id}`}>
							<option value="yes" selected={existingValue(item.id) === 'yes'}>Yes</option>
							<option value="no" selected={existingValue(item.id) === 'no'}>No</option>
						</select>
					{:else if item.item_type === 'pass_fail'}
						<select class="field-select" id={`item_${item.id}`} name={`item_${item.id}`}>
							<option value="pass" selected={existingValue(item.id) === 'pass'}>Pass</option>
							<option value="fail" selected={existingValue(item.id) === 'fail'}>Fail</option>
						</select>
					{:else if item.item_type === 'number' || item.item_type === 'temperature'}
						<input class="field-input" type="number" step="0.1" id={`item_${item.id}`} name={`item_${item.id}`} value={existingValue(item.id)} />
					{:else if item.item_type === 'text' || item.item_type === 'signature'}
						<input class="field-input" id={`item_${item.id}`} name={`item_${item.id}`} value={existingValue(item.id)} placeholder={item.item_type === 'signature' ? 'Type full name to sign' : ''} />
					{:else if item.item_type === 'image' || item.item_type === 'video'}
						<input type="file" id={`item_${item.id}`} name={`item_${item.id}`} accept={item.item_type === 'image' ? 'image/*' : 'video/*'} />
					{/if}
				</div>
			{/each}

			<button class="btn btn-primary full-width" style="margin-top: 16px;" type="submit">Submit checklist</button>
		</form>
	</div>
</div>
