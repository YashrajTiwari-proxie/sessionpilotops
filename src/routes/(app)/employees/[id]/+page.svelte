<script lang="ts">
	import { enhance } from '$app/forms';
	import EmptyState from '$lib/components/EmptyState.svelte';
	import EmployeeCalendar from './EmployeeCalendar.svelte';
	import { currencySymbol } from '$lib/currency';
	import { CONTRACT_TYPES, getContractType } from '$lib/contractTypes';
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

{#if data.canManage}
	<div class="card employee-id-card" style={`--card-accent: ${data.cardSettings.color};`}>
		<div class="card-body id-card-body">
			<div class="id-card-avatar" style={`background: ${data.cardSettings.color};`}>
				{#if data.employee.avatar_url}
					<img src={data.employee.avatar_url} alt={data.employee.full_name} />
				{:else}
					{initialsOf(data.employee.full_name)}
				{/if}
			</div>
			<div class="id-card-info">
				<p class="id-card-name">{data.employee.full_name}</p>
				<div class="id-card-fields">
					{#if data.cardSettings.show_role}
						<span class="id-card-field"><span class="id-card-field-label">Role</span>{data.employee.role.replace('_', ' ')}</span>
					{/if}
					{#if data.cardSettings.show_branch}
						<span class="id-card-field"><span class="id-card-field-label">Branch</span>{data.employee.branches?.name ?? '—'}</span>
					{/if}
					{#if data.cardSettings.show_employee_code}
						<span class="id-card-field"><span class="id-card-field-label">ID</span>{data.employee.employee_code ?? '—'}</span>
					{/if}
					{#if data.cardSettings.show_phone}
						<span class="id-card-field"><span class="id-card-field-label">Phone</span>{data.employee.phone ?? '—'}</span>
					{/if}
					{#if data.cardSettings.show_email}
						<span class="id-card-field"><span class="id-card-field-label">Email</span>{data.loginEmail ?? '—'}</span>
					{/if}
				</div>
			</div>
		</div>
	</div>
{/if}

<div class="profile-grid">
<div class="profile-main">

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

{#if data.canManage && data.contractMakerEnabled}
	<div class="card" style="margin-bottom: 20px;">
		<div class="card-header"><span class="card-title">Contract</span></div>
		<div class="card-body">
			{#if !data.businessInfoComplete}
				<div style="margin-bottom: 20px; padding-bottom: 16px; border-bottom: 1px solid var(--border);">
					<p class="section-label" style="margin-bottom: 6px;">Business info</p>
					<p class="field-hint" style="margin-bottom: 10px;">Entered once and reused automatically for every employee's contract.</p>
					{#if data.isOwner}
						<form method="POST" action="?/saveBusinessInfo" use:enhance style="display: flex; gap: 12px; flex-wrap: wrap;">
							<div class="field" style="flex: 1; min-width: 160px;">
								<label class="field-label" for="businessName">Name</label>
								<input class="field-input" id="businessName" name="businessName" type="text" value={data.businessInfo?.name ?? ''} required />
							</div>
							<div class="field" style="flex: 1; min-width: 160px;">
								<label class="field-label" for="businessPhone">Phone</label>
								<input class="field-input" id="businessPhone" name="businessPhone" type="text" value={data.businessInfo?.phone ?? ''} required />
							</div>
							<div class="field" style="flex: 2; min-width: 220px;">
								<label class="field-label" for="businessAddress">Address</label>
								<input class="field-input" id="businessAddress" name="businessAddress" type="text" value={data.businessInfo?.address ?? ''} required />
							</div>
							<div class="field" style="flex: 1; min-width: 160px;">
								<label class="field-label" for="businessOrgNumber">Org number</label>
								<input class="field-input" id="businessOrgNumber" name="businessOrgNumber" type="text" value={data.businessInfo?.org_number ?? ''} required />
							</div>
							<button class="btn btn-primary" type="submit" style="align-self: flex-end;">Save business info</button>
						</form>
					{:else}
						<p class="field-error">Ask the restaurant owner to fill in business info before contracts can be generated.</p>
					{/if}
				</div>
			{/if}

			{#if !data.contractProfile}
				<form method="POST" action="?/saveContractDetails" use:enhance style="display: flex; gap: 8px; align-items: flex-end; flex-wrap: wrap;">
					<div class="field" style="flex: 1; min-width: 200px;">
						<label class="field-label" for="agreementType">Agreement type</label>
						<select class="field-select" id="agreementType" name="agreementType" required>
							<option value="">Select agreement type...</option>
							{#each CONTRACT_TYPES as t (t.key)}
								<option value={t.key}>{t.label}</option>
							{/each}
						</select>
					</div>
					<button class="btn btn-primary" type="submit">Set up contract</button>
				</form>
			{:else}
				{@const contractType = getContractType(data.contractProfile.agreement_type)}
				{#if contractType}
					{#if data.driftDetected}
						<p class="field-hint" style="color: var(--danger); font-weight: 500; margin-bottom: 14px;">
							Contract details have changed since the last generated document — consider generating an updated version.
						</p>
					{/if}

					<form method="POST" action="?/saveContractDetails" use:enhance>
						<input type="hidden" name="agreementType" value={contractType.key} />
						{#each contractType.sections as section (section.heading)}
							<p class="section-label" style="margin: 16px 0 6px;">{section.heading}</p>
							<div style="display: flex; flex-wrap: wrap; gap: 12px;">
								{#each section.fields as field (field.key)}
									<div class="field" style="flex: 1; min-width: 200px; margin-top: 0;">
										<label class="field-label" for={field.key}>{field.label}</label>
										{#if field.type === 'textarea'}
											<textarea class="field-input" id={field.key} name={field.key} rows="3"
												>{data.contractProfile.data?.[field.key] ?? field.default ?? ''}</textarea
											>
										{:else if field.type === 'radio'}
											<div style="display: flex; flex-direction: column; gap: 4px; margin-top: 4px;">
												{#each field.options ?? [] as opt (opt.value)}
													<label style="display: flex; align-items: center; gap: 6px; font-size: 13px;">
														<input type="radio" name={field.key} value={opt.value} checked={data.contractProfile.data?.[field.key] === opt.value} />
														{opt.label}
													</label>
												{/each}
											</div>
										{:else}
											<input
												class="field-input"
												id={field.key}
												name={field.key}
												type={field.type === 'number' ? 'number' : field.type === 'date' ? 'date' : 'text'}
												value={data.contractProfile.data?.[field.key] ?? field.default ?? ''}
												placeholder={field.placeholder ?? ''}
											/>
										{/if}
									</div>
								{/each}
							</div>
						{/each}
						<button class="btn btn-primary" style="margin-top: 16px;" type="submit">Save details</button>
					</form>

					<form method="POST" action="?/generateEmployeeContract" use:enhance style="margin-top: 16px;">
						<button class="btn btn-primary" type="submit" disabled={!data.businessInfoComplete}>
							{data.contracts.length === 0 ? 'Generate contract' : data.driftDetected ? 'Generate updated contract' : 'Regenerate contract'}
						</button>
						{#if !data.businessInfoComplete}<span class="field-hint" style="margin-left: 8px;">Fill in business info above first.</span>{/if}
					</form>

					{#if data.contracts.length > 0}
						<p class="section-label" style="margin: 20px 0 8px;">Contract history</p>
						<ul style="list-style: none; padding: 0; margin: 0; display: flex; flex-direction: column; gap: 6px;">
							{#each data.contracts as c (c.id)}
								<li style="display: flex; justify-content: space-between; align-items: center; font-size: 13px;">
									<span>Version {c.version} · <span class="badge {c.status === 'active' ? 'success' : 'muted'}">{c.status}</span> · {new Date(c.generated_at as string).toLocaleDateString()}</span>
									<a href={`/employees/${data.employee.id}/contracts/${c.id}/pdf`} class="btn btn-ghost">Download PDF</a>
								</li>
							{/each}
						</ul>
					{/if}
				{/if}
			{/if}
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

</div>

{#if data.canManage}
	<div class="profile-sidebar">
		<div class="card" style="margin-bottom: 12px;">
			<div class="card-body" style="padding: 12px 14px;">
				<p class="stat-label" style="margin-bottom: 6px;">Hours Worked ({data.calendarMonth})</p>
				<div style="display: flex; align-items: baseline; gap: 5px;">
					<span class="hero-number" style="font-size: 22px;">{(data.workedMinutes / 60).toFixed(1)}</span>
					<span style="font-size: 11px; color: var(--muted);">hrs</span>
				</div>
				<p class="field-hint" style="margin-top: 2px;">
					{data.workedDays} day{data.workedDays === 1 ? '' : 's'}{#if data.overtimeMinutes > 0} · {(data.overtimeMinutes / 60).toFixed(1)}h overtime{/if}
				</p>
				{#if data.isCheckedInNow}
					<p style="margin-top: 6px; font-size: 11px; font-weight: 600; color: var(--success);">🟢 Onsite now</p>
				{/if}
			</div>
		</div>

		<div class="card">
			<div class="card-body" style="padding: 10px;">
				<EmployeeCalendar
					shiftsByDate={data.shiftsByDate}
					attendanceByDate={data.attendanceByDate}
					isCheckedInNow={data.isCheckedInNow}
					calendarMonth={data.calendarMonth}
					timeFormat={data.restaurant?.time_format ?? '24h'}
				/>
			</div>
		</div>
	</div>
{/if}

</div>

<style>
	.profile-grid {
		display: grid;
		grid-template-columns: 1fr 220px;
		gap: 20px;
		align-items: start;
	}

	.profile-sidebar {
		position: sticky;
		top: 16px;
	}

	@media (max-width: 880px) {
		.profile-grid {
			grid-template-columns: 1fr;
		}

		.profile-sidebar {
			position: static;
		}
	}

	.employee-id-card {
		margin-bottom: 20px;
		border-left: 5px solid var(--card-accent, var(--primary));
	}

	.id-card-body {
		display: flex;
		align-items: center;
		gap: 14px;
		flex-wrap: wrap;
	}

	.id-card-avatar {
		width: 56px;
		height: 56px;
		border-radius: 50%;
		display: flex;
		align-items: center;
		justify-content: center;
		color: #fff;
		font-weight: 700;
		font-size: 18px;
		flex: 0 0 auto;
		overflow: hidden;
	}

	.id-card-avatar img {
		width: 100%;
		height: 100%;
		object-fit: cover;
	}

	.id-card-info {
		min-width: 0;
		flex: 1;
	}

	.id-card-name {
		font-size: 15px;
		font-weight: 700;
		margin-bottom: 6px;
	}

	.id-card-fields {
		display: flex;
		flex-wrap: wrap;
		gap: 6px 18px;
	}

	.id-card-field {
		font-size: 12px;
		color: var(--text-2);
	}

	.id-card-field-label {
		display: block;
		font-size: 10px;
		color: var(--muted-2);
		text-transform: uppercase;
		letter-spacing: 0.04em;
	}
</style>
