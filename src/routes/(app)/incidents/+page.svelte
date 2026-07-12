<script lang="ts">
	import { enhance } from '$app/forms';
	import EmptyState from '$lib/components/EmptyState.svelte';
	import Modal from '$lib/components/Modal.svelte';
	import type { ActionData, PageData } from './$types';

	let { data, form }: { data: PageData; form: ActionData } = $props();

	let reporting = $state(false);

	const TYPE_LABELS: Record<string, string> = {
		incident: 'Incident',
		near_miss: 'Near miss',
		customer_complaint: 'Customer complaint',
		equipment_failure: 'Equipment failure',
		food_contamination: 'Food contamination'
	};

	const STATUS_LABELS: Record<string, string> = {
		open: 'Open',
		in_review: 'In review',
		resolved: 'Resolved'
	};

	let openCount = $derived(data.incidents.filter((i) => i.status !== 'resolved').length);
</script>

<svelte:head>
	<title>Incidents - SessionPilot OPS</title>
</svelte:head>

<div class="page-header">
	<div>
		<h1 class="page-title">Incidents</h1>
		<p class="page-sub">
			Report and track incidents, near misses, complaints and equipment failures.
			{#if data.canTriage}· {openCount} open{/if}
		</p>
	</div>
	<button class="btn btn-primary" onclick={() => (reporting = true)}>+ Report incident</button>
</div>

{#if form?.error}
	<p class="field-error" style="margin-bottom: 14px;">{form.error}</p>
{/if}

<Modal open={reporting} title="Report Incident" onClose={() => (reporting = false)}>
	<form
		method="POST"
		action="?/report"
		enctype="multipart/form-data"
		use:enhance={() => {
			return async ({ update, result }) => {
				await update();
				if (result.type === 'success') reporting = false;
			};
		}}
	>
		<div style="display: flex; gap: 12px; flex-wrap: wrap;">
			<div class="field" style="flex: 1; min-width: 150px;">
				<label class="field-label" for="type">Type</label>
				<select class="field-select" id="type" name="type">
					{#each Object.entries(TYPE_LABELS) as [value, label]}
						<option {value}>{label}</option>
					{/each}
				</select>
			</div>
			<div class="field" style="flex: 1; min-width: 120px; margin-top: 0;">
				<label class="field-label" for="severity">Severity</label>
				<select class="field-select" id="severity" name="severity">
					<option value="low">Low</option>
					<option value="medium" selected>Medium</option>
					<option value="high">High</option>
				</select>
			</div>
		</div>
		{#if data.branches.length > 0}
			<div class="field">
				<label class="field-label" for="branchId">Branch</label>
				<select class="field-select" id="branchId" name="branchId">
					<option value="">Not branch-specific</option>
					{#each data.branches as branch}
						<option value={branch.id}>{branch.name}</option>
					{/each}
				</select>
			</div>
		{/if}
		<div class="field">
			<label class="field-label" for="description">What happened?</label>
			<textarea class="field-textarea" id="description" name="description" required placeholder="Describe the incident, where it happened and who was involved."></textarea>
		</div>
		<div class="field">
			<label class="field-label" for="photo">Photo (optional)</label>
			<input type="file" id="photo" name="photo" accept="image/*" />
		</div>
		<button class="btn btn-primary" style="margin-top: 12px;" type="submit">Submit report</button>
	</form>
</Modal>

{#if data.incidents.length === 0}
	<div class="card" style="min-height: 120px; position: relative;">
		<EmptyState message="No incidents reported. That's a good thing!" />
	</div>
{:else}
	<div style="display: flex; flex-direction: column; gap: 10px;">
		{#each data.incidents as incident (incident.id)}
			<div class="card">
				<div class="card-body">
					<div style="display: flex; justify-content: space-between; gap: 10px; flex-wrap: wrap;">
						<div style="min-width: 0; flex: 1;">
							<div style="display: flex; align-items: center; gap: 6px; flex-wrap: wrap;">
								<span class="badge muted">{TYPE_LABELS[incident.type] ?? incident.type}</span>
								<span class="badge {incident.severity === 'high' ? 'danger' : incident.severity === 'medium' ? '' : 'muted'}">
									{incident.severity} severity
								</span>
								<span class="badge {incident.status === 'resolved' ? 'success' : incident.status === 'open' ? 'danger' : ''}">
									{STATUS_LABELS[incident.status] ?? incident.status}
								</span>
							</div>
							<p style="font-size: 13px; color: var(--text-2); margin-top: 8px; white-space: pre-wrap;">{incident.description}</p>
							<p class="row-meta" style="margin-top: 8px;">
								Reported by
								{#if incident.reported_by}<a href={`/employees/${incident.reported_by}`} style="color: inherit;">{incident.reporter?.full_name ?? 'Employee'}</a>{:else}Employee{/if}
								· {new Date(incident.created_at).toLocaleString()}
								{#if incident.branches?.name}· {incident.branches.name}{/if}
								{#if incident.assignee?.full_name}· assigned to <a href={`/employees/${incident.assigned_to}`} style="color: inherit;">{incident.assignee.full_name}</a>{/if}
							</p>
							{#if incident.photoUrl}
								<a href={incident.photoUrl} target="_blank" rel="noreferrer">
									<img src={incident.photoUrl} alt="Incident evidence" style="margin-top: 10px; max-width: 220px; max-height: 140px; border-radius: var(--radius-sm); border: 1px solid var(--border); object-fit: cover;" />
								</a>
							{/if}
						</div>
						{#if data.canTriage}
							<form method="POST" action="?/update" use:enhance class="triage-form">
								<input type="hidden" name="id" value={incident.id} />
								<div class="field" style="margin-top: 0;">
									<label class="field-label" for={`status-${incident.id}`}>Status</label>
									<select class="field-select" id={`status-${incident.id}`} name="status" value={incident.status}>
										<option value="open">Open</option>
										<option value="in_review">In review</option>
										<option value="resolved">Resolved</option>
									</select>
								</div>
								<div class="field">
									<label class="field-label" for={`assign-${incident.id}`}>Assign to</label>
									<select class="field-select" id={`assign-${incident.id}`} name="assignedTo" value={incident.assigned_to ?? ''}>
										<option value="">Unassigned</option>
										{#each data.managers as manager}
											<option value={manager.id}>{manager.full_name}</option>
										{/each}
									</select>
								</div>
								<button class="btn btn-ghost" style="margin-top: 10px; width: 100%;" type="submit">Update</button>
							</form>
						{/if}
					</div>
				</div>
			</div>
		{/each}
	</div>
{/if}

<style>
	.triage-form {
		flex: 0 0 190px;
		border-left: 1px solid var(--border-2);
		padding-left: 14px;
	}

	@media (max-width: 640px) {
		.triage-form {
			flex: 1 1 100%;
			border-left: none;
			padding-left: 0;
			border-top: 1px solid var(--border-2);
			padding-top: 12px;
		}
	}
</style>
