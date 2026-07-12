<script lang="ts">
	import { enhance } from '$app/forms';
	import EmptyState from '$lib/components/EmptyState.svelte';
	import { currencySymbol } from '$lib/currency';
	import type { ActionData, PageData } from './$types';

	let { data, form }: { data: PageData; form: ActionData } = $props();
	let currency = $derived(data.restaurant?.currency ?? 'SEK');

	let assignedIds = $derived(new Set(data.employeeJobRoles.map((r) => r.job_role_id)));
	let availableJobRoles = $derived(data.allJobRoles.filter((r) => !assignedIds.has(r.id)));

	let pinValue = $state(data.employee.pin_code ?? '');
	let confirmingDelete = $state(false);

	function generatePin() {
		pinValue = String(Math.floor(1000 + Math.random() * 9000));
	}

	function initialsOf(name: string) {
		return name
			.split(' ')
			.map((p) => p[0])
			.filter(Boolean)
			.slice(0, 2)
			.join('')
			.toUpperCase();
	}
</script>

<svelte:head>
	<title>{data.employee.full_name} - SessionPilot OPS</title>
</svelte:head>

<a href="/employees" class="back-link">&larr; Back to employees</a>

<div style="display: flex; align-items: center; gap: 12px; margin-bottom: 16px;">
	{#if data.employee.avatar_url}
		<img src={data.employee.avatar_url} alt={data.employee.full_name} class="avatar" style="width: 44px; height: 44px; font-size: 15px; object-fit: cover;" />
	{:else}
		<span class="avatar" style="width: 44px; height: 44px; font-size: 15px;">
			{initialsOf(data.employee.full_name)}
		</span>
	{/if}
	<div>
		<h1 class="page-title" style="margin-bottom: 2px;">{data.employee.full_name}</h1>
		<p style="font-size: 12px; color: var(--muted);">
			{data.employee.role.replace('_', ' ')} · {data.employee.branches?.name ?? 'Unassigned'} · {data.employee.employee_code ?? 'No employee ID'}
		</p>
	</div>
</div>

{#if form?.error}
	<p class="field-error" style="margin-bottom: 14px;">{form.error}</p>
{/if}

<div class="card" style="margin-bottom: 20px;">
	<div class="card-header"><span class="card-title">Personal Info</span></div>
	<div class="card-body" style="display: flex; flex-direction: column; gap: 8px; font-size: 13px;">
		<div><span class="stat-label">Phone</span> <span>{data.employee.phone ?? '—'}</span></div>
		<div><span class="stat-label">Employment status</span> <span class="badge muted">{data.employee.employment_status.replace('_', ' ')}</span></div>
	</div>
</div>

{#if data.canManage}
	<div class="card" style="margin-bottom: 20px;">
		<div class="card-header"><span class="card-title">Pay & Time Clock</span></div>
		<div class="card-body">
			<form method="POST" action="?/updatePay" use:enhance>
				<div style="display: flex; gap: 12px; flex-wrap: wrap;">
					<div class="field" style="flex: 1; min-width: 140px;">
						<label class="field-label" for="hourlyRate">Hourly rate ({currencySymbol(currency)})</label>
						<input
							class="field-input"
							id="hourlyRate"
							name="hourlyRate"
							type="number"
							step="0.01"
							min="0"
							value={data.employee.hourly_rate ?? ''}
							placeholder="e.g. 165"
						/>
						<span class="field-hint">Used to estimate labour cost on the Payroll page.</span>
					</div>
					<div class="field" style="flex: 1; min-width: 140px; margin-top: 0;">
						<label class="field-label" for="pinCode">Kiosk clock-in code</label>
						<div style="display: flex; gap: 6px;">
							<input
								class="field-input"
								id="pinCode"
								name="pinCode"
								inputmode="numeric"
								pattern={'\\d{4,8}'}
								bind:value={pinValue}
								placeholder="4-8 digits"
								style="flex: 1;"
							/>
							<button class="btn btn-ghost" type="button" onclick={generatePin}>Generate</button>
						</div>
						<span class="field-hint">Entered on the branch kiosk link to clock in and out.</span>
					</div>
				</div>
				<button class="btn btn-primary" style="margin-top: 12px;" type="submit">Save</button>
			</form>
		</div>
	</div>
{/if}

<div class="card" style="margin-bottom: 20px;">
	<div class="card-header"><span class="card-title">Job Roles</span></div>
	<div class="card-body">
		<div style="display: flex; flex-wrap: wrap; gap: 6px; margin-bottom: 10px;">
			{#each data.employeeJobRoles as link}
				<span class="badge muted" style="display: inline-flex; align-items: center; gap: 4px;">
					{link.name}
					{#if data.canManage}
						<form method="POST" action="?/removeJobRole" use:enhance style="display: inline;">
							<input type="hidden" name="jobRoleId" value={link.job_role_id} />
							<button type="submit" style="background: none; border: none; cursor: pointer; color: inherit; padding: 0; font-size: 11px;">✕</button>
						</form>
					{/if}
				</span>
			{:else}
				<span style="font-size: 12px; color: var(--muted-2);">No job roles assigned yet.</span>
			{/each}
		</div>
		{#if data.canManage && availableJobRoles.length > 0}
			<form method="POST" action="?/assignJobRole" use:enhance style="display: flex; gap: 8px;">
				<select class="field-select" name="jobRoleId" required>
					<option value="">Select job role...</option>
					{#each availableJobRoles as r}
						<option value={r.id}>{r.name}</option>
					{/each}
				</select>
				<button class="btn btn-primary" type="submit">Assign</button>
			</form>
		{:else if data.canManage}
			<span class="field-hint">All available job roles are already assigned. Create more on the Roles & Responsibilities page.</span>
		{/if}
	</div>
</div>

<div class="card">
	<div class="card-header"><span class="card-title">Documents</span></div>
	<div class="card-body">
		{#if data.canManage}
			<form method="POST" action="?/uploadDocument" enctype="multipart/form-data" use:enhance style="display: flex; gap: 8px; align-items: flex-end; flex-wrap: wrap; margin-bottom: 16px;">
				<div class="field">
					<label class="field-label" for="docType">Document type</label>
					<select class="field-select" id="docType" name="docType">
						{#each data.docTypes as t}
							<option value={t}>{t.replace('_', ' ')}</option>
						{/each}
					</select>
				</div>
				<div class="field">
					<label class="field-label" for="file">File</label>
					<input type="file" id="file" name="file" required />
				</div>
				<button class="btn btn-primary" type="submit">Upload</button>
			</form>
		{/if}

		{#if data.documents.length === 0}
			<EmptyState message="No documents uploaded yet." />
		{:else}
			<ul style="list-style: none; padding: 0; margin: 0; display: flex; flex-direction: column; gap: 8px;">
				{#each data.documents as doc}
					<li style="display: flex; justify-content: space-between; align-items: center; font-size: 13px;">
						<div>
							<span class="badge muted">{doc.doc_type.replace('_', ' ')}</span>
							{#if doc.url}
								<a href={doc.url} target="_blank" rel="noreferrer" style="margin-left: 8px; color: var(--primary-dark);">View</a>
							{/if}
						</div>
						{#if data.canManage}
							<form method="POST" action="?/deleteDocument" use:enhance>
								<input type="hidden" name="id" value={doc.id} />
								<input type="hidden" name="filePath" value={doc.file_path} />
								<button class="btn btn-ghost icon-btn" title="Delete" type="submit">
									<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
										<path d="M3 6h18M8 6V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2m3 0v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6h14z" />
									</svg>
								</button>
							</form>
						{/if}
					</li>
				{/each}
			</ul>
		{/if}
	</div>
</div>
