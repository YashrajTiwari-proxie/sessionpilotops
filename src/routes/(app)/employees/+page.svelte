<script lang="ts">
	import { enhance } from '$app/forms';
	import EmptyState from '$lib/components/EmptyState.svelte';
	import Modal from '$lib/components/Modal.svelte';
	import { formatCurrency } from '$lib/currency';
	import type { ActionData, PageData } from './$types';

	let { data, form }: { data: PageData; form: ActionData } = $props();
	let currency = $derived(data.restaurant?.currency ?? 'SEK');

	const ROLES = ['owner', 'ops_manager', 'manager', 'supervisor', 'employee'];
	const STATUSES = ['active', 'on_leave', 'terminated'];
	let showInvite = $state(false);
	let inviteStep = $state<'form' | 'done'>('form');
	let showCardSettings = $state(false);

	function openInvite() {
		inviteStep = 'form';
		invitePassword = '';
		showInvite = true;
	}
	let editingId = $state<string | null>(null);
	let invitePassword = $state('');

	function generateInvitePassword() {
		const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnpqrstuvwxyz23456789';
		invitePassword = Array.from({ length: 10 }, () => chars[Math.floor(Math.random() * chars.length)]).join('');
	}

	let editingEmployee = $derived(data.employees.find((e) => e.id === editingId) ?? null);
	let confirmingDeleteId = $state<string | null>(null);

	function closeEditModal() {
		editingId = null;
		confirmingDeleteId = null;
	}

	let activeCount = $derived(data.employees.filter((e) => e.employment_status === 'active').length);
	let managerCount = $derived(data.employees.filter((e) => ['owner', 'ops_manager', 'manager'].includes(e.role)).length);
	let paySetCount = $derived(data.employees.filter((e) => e.hourly_rate).length);
	let pinSetCount = $derived(data.employees.filter((e) => e.pin_code).length);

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
	<title>Employees - SessionPilot OPS</title>
</svelte:head>

<div class="page-header">
	<div>
		<h1 class="page-title">Employees</h1>
		<p class="page-sub">Invite your team and manage their roles and details.</p>
	</div>
	<div style="display: flex; gap: 8px;">
		<button class="btn btn-ghost" onclick={() => (showCardSettings = true)}>Customize employee card</button>
		<button class="btn btn-primary" onclick={openInvite}>+ Invite employee</button>
	</div>
</div>

<Modal open={showCardSettings} title="Customize Employee Card" onClose={() => (showCardSettings = false)}>
	<p class="field-hint" style="margin-bottom: 12px;">
		This is the shared look for every employee's card, shown on their profile page.
	</p>
	<form
		method="POST"
		action="?/updateCardSettings"
		use:enhance={() => {
			return async ({ update }) => {
				await update();
			};
		}}
	>
		<div class="field">
			<label class="field-label" for="cardColor">Card color</label>
			<input class="card-color-input" type="color" id="cardColor" name="color" value={data.cardSettings.color} />
		</div>
		<p class="field-label" style="margin-top: 14px; margin-bottom: 6px;">Fields to show</p>
		<label class="card-field-toggle">
			<input type="checkbox" name="showRole" checked={data.cardSettings.show_role} />
			Role
		</label>
		<label class="card-field-toggle">
			<input type="checkbox" name="showBranch" checked={data.cardSettings.show_branch} />
			Branch
		</label>
		<label class="card-field-toggle">
			<input type="checkbox" name="showPhone" checked={data.cardSettings.show_phone} />
			Phone
		</label>
		<label class="card-field-toggle">
			<input type="checkbox" name="showEmail" checked={data.cardSettings.show_email} />
			Email
		</label>
		<label class="card-field-toggle">
			<input type="checkbox" name="showEmployeeCode" checked={data.cardSettings.show_employee_code} />
			Employee code
		</label>
		<button class="btn btn-primary" style="margin-top: 14px;" type="submit">Save</button>
		{#if form?.cardSettingsSaved}<span class="field-hint" style="margin-left: 10px; color: var(--success);">Saved.</span>{/if}
	</form>
</Modal>

{#if form?.error}
	<p class={form && 'limitReached' in form && form.limitReached ? 'limit-banner' : 'field-error'} style="margin-bottom: 14px;">{form.error}</p>
{/if}
{#if form?.success && !form?.cardSettingsSaved}
	<div class="badge success" style="display: inline-flex; margin-bottom: 14px;">Saved.</div>
{/if}

{#if data.employees.length > 0}
	<div class="stat-row">
		<div class="stat-tile">
			<span class="stat-label">Team Size</span>
			<span class="stat-number">{data.employees.length}</span>
			<span class="stat-caption">{activeCount} active</span>
		</div>
		<div class="stat-tile">
			<span class="stat-label">Managers+</span>
			<span class="stat-number">{managerCount}</span>
			<span class="stat-caption">owner, ops manager, manager</span>
		</div>
		<div class="stat-tile">
			<span class="stat-label">Pay Set</span>
			<span class="stat-number">{paySetCount}/{data.employees.length}</span>
			<span class="stat-caption">have an hourly rate</span>
		</div>
		<div class="stat-tile">
			<span class="stat-label">Kiosk Ready</span>
			<span class="stat-number">{pinSetCount}/{data.employees.length}</span>
			<span class="stat-caption">have a clock-in code</span>
		</div>
	</div>
{/if}

<Modal open={showInvite} title="Invite Employee" onClose={() => (showInvite = false)}>
	{#if inviteStep === 'done' && form?.employeeCode}
		<p class="field-hint" style="margin-bottom: 8px;">
			Account created for {form.invitedName} - give them their employee ID and the password you set. They'll enter both on the login screen.
		</p>
		<div class="cred-row">
			<span class="cred-label">Employee ID</span>
			<code class="cred-value">{form.employeeCode}</code>
		</div>
		<button class="btn btn-primary" style="margin-top: 14px;" type="button" onclick={() => (showInvite = false)}>Done</button>
	{:else}
		<form
			method="POST"
			action="?/inviteEmployee"
			use:enhance={() => {
				return async ({ update, result }) => {
					await update();
					if (result.type === 'success') inviteStep = 'done';
				};
			}}
		>
			<div class="field">
				<label class="field-label" for="fullName">Full name</label>
				<input class="field-input" id="fullName" name="fullName" required />
			</div>
			<div class="field">
				<label class="field-label" for="password">Password</label>
				<div style="display: flex; gap: 6px;">
					<input class="field-input" type="text" id="password" name="password" bind:value={invitePassword} minlength="6" required style="flex: 1;" />
					<button class="btn btn-ghost" type="button" onclick={generateInvitePassword}>Generate</button>
				</div>
				<span class="field-hint">No email needed - they'll log in with an employee ID (generated automatically) and this password.</span>
			</div>
			<div style="display: flex; gap: 10px;">
				<div class="field" style="flex: 1;">
					<label class="field-label" for="role">Role</label>
					<select class="field-select" id="role" name="role">
						{#each ROLES as r}
							<option value={r}>{r.replace('_', ' ')}</option>
						{/each}
					</select>
				</div>
				<div class="field" style="flex: 1;">
					<label class="field-label" for="branchId">Branch</label>
					<select class="field-select" id="branchId" name="branchId">
						<option value="">Unassigned</option>
						{#each data.branches as b}
							<option value={b.id}>{b.name}</option>
						{/each}
					</select>
				</div>
			</div>
			<button class="btn btn-primary" style="margin-top: 10px;" type="submit">Create account</button>
		</form>
	{/if}
</Modal>

<Modal open={editingEmployee !== null} title={editingEmployee?.full_name ?? 'Edit Employee'} onClose={closeEditModal}>
	{#if editingEmployee}
		<form
			method="POST"
			action="?/updateEmployee"
			use:enhance={() => {
				return async ({ update }) => {
					await update();
					closeEditModal();
				};
			}}
		>
			<input type="hidden" name="id" value={editingEmployee.id} />
			<div class="field">
				<label class="field-label" for="edit-role">Role</label>
				<select class="field-select" id="edit-role" name="role">
					{#each ROLES as r}
						<option value={r} selected={r === editingEmployee.role}>{r.replace('_', ' ')}</option>
					{/each}
				</select>
			</div>
			<div class="field">
				<label class="field-label" for="edit-branch">Branch</label>
				<select class="field-select" id="edit-branch" name="branchId">
					<option value="">Unassigned</option>
					{#each data.branches as b}
						<option value={b.id} selected={b.id === editingEmployee.branch_id}>{b.name}</option>
					{/each}
				</select>
			</div>
			<div class="field">
				<label class="field-label" for="edit-status">Employment status</label>
				<select class="field-select" id="edit-status" name="employmentStatus">
					{#each STATUSES as s}
						<option value={s} selected={s === editingEmployee.employment_status}>{s.replace('_', ' ')}</option>
					{/each}
				</select>
			</div>
			<button class="btn btn-primary" style="margin-top: 10px;" type="submit">Save changes</button>
		</form>

		<div class="modal-extra-actions">
			{#if !editingEmployee.employee_code}
				<form method="POST" action="?/generateEmployeeCode" use:enhance>
					<input type="hidden" name="id" value={editingEmployee.id} />
					<button class="btn btn-ghost" type="submit">Generate employee ID</button>
				</form>
			{/if}
			<a class="btn btn-ghost" href={`/employees/${editingEmployee.id}`}>Pay & kiosk code →</a>
			<form method="POST" action="?/resetPassword" use:enhance>
				<input type="hidden" name="id" value={editingEmployee.id} />
				<button class="btn btn-ghost" type="submit">Reset password</button>
			</form>
		</div>

		<div class="field" style="margin-top: 6px;">
			<label class="field-label" for="edit-login-email">Login email (optional)</label>
			<form method="POST" action="?/updateLoginEmail" use:enhance style="display: flex; gap: 8px;">
				<input type="hidden" name="id" value={editingEmployee.id} />
				<input class="field-input" id="edit-login-email" name="loginEmail" type="email" placeholder="name@example.com" style="flex: 1;" />
				<button class="btn btn-ghost" type="submit">Save</button>
			</form>
			<span class="field-hint">
				Employees normally log in with their employee ID. Setting an email here lets them log in with it instead - either works
				afterward.
			</span>
			{#if form?.loginEmailSetFor === editingEmployee.id && form?.loginEmail}
				<p class="field-hint" style="color: var(--primary-dark); margin-top: 4px;">Login email set to {form.loginEmail}.</p>
			{/if}
		</div>

		{#if editingEmployee.id !== data.profile?.id}
			<div class="danger-zone">
				{#if confirmingDeleteId === editingEmployee.id}
					<p class="field-hint" style="margin-bottom: 10px;">
						{editingEmployee.full_name} will no longer be able to log in. Their shift, attendance and chat history stays in the
						system - this can be undone later by setting their employment status back to active.
					</p>
					<form
						method="POST"
						action="?/deleteEmployee"
						use:enhance={() => {
							return async ({ update }) => {
								await update();
								closeEditModal();
							};
						}}
						style="display: flex; gap: 8px;"
					>
						<input type="hidden" name="id" value={editingEmployee.id} />
						<button class="btn btn-danger" type="submit">Confirm delete</button>
						<button class="btn btn-ghost" type="button" onclick={() => (confirmingDeleteId = null)}>Cancel</button>
					</form>
				{:else}
					<button class="btn btn-danger" type="button" onclick={() => (confirmingDeleteId = editingEmployee.id)}>
						Delete employee
					</button>
				{/if}
			</div>
		{/if}

		{#if form?.resetPasswordFor === editingEmployee.id && form?.tempPassword}
			<div class="reset-password-panel">
				<p class="field-hint" style="margin-bottom: 8px;">
					New password for {editingEmployee.full_name} - relay it to them now, it won't be shown again.
				</p>
				<div class="cred-row">
					<span class="cred-label">Password</span>
					<code class="cred-value">{form.tempPassword}</code>
				</div>
			</div>
		{/if}
	{/if}
</Modal>

<p class="section-label" style="margin-bottom: 8px;">Team</p>

{#if data.employees.length === 0}
	<div class="card" style="min-height: 100px; position: relative;">
		<EmptyState message="No employees yet. Invite your first team member above." />
	</div>
{:else}
	<div class="employee-list">
		{#each data.employees as emp (emp.id)}
			<div class="card employee-row">
				<div class="card-body employee-row-body">
					<div class="employee-identity">
						{#if emp.avatar_url}
							<img src={emp.avatar_url} alt={emp.full_name} class="avatar" style="object-fit: cover;" />
						{:else}
							<span class="avatar">{initialsOf(emp.full_name)}</span>
						{/if}
						<div class="employee-name-block">
							<a href={`/employees/${emp.id}`} class="employee-name">{emp.full_name}</a>
							<span class="employee-meta">
								{emp.role.replace('_', ' ')}
								{#if emp.branches?.name}· {emp.branches.name}{:else}· Unassigned{/if}
							</span>
						</div>
					</div>

					<div class="employee-badges">
						<span class="badge {emp.employment_status === 'active' ? 'success' : emp.employment_status === 'terminated' ? 'danger' : 'muted'}">
							{emp.employment_status.replace('_', ' ')}
						</span>
						{#if emp.hourly_rate}<span class="badge">{formatCurrency(emp.hourly_rate, currency)}/h</span>{/if}
						<span class="badge muted">{emp.employee_code ?? 'No ID'}</span>
					</div>

					<button class="btn btn-ghost employee-edit-btn" onclick={() => (editingId = emp.id)}>Edit</button>
				</div>
			</div>
		{/each}
	</div>
{/if}

<style>
	.card-color-input {
		width: 60px;
		height: 34px;
		padding: 2px;
		border: 1px solid var(--border-2);
		border-radius: var(--radius-sm);
		background: var(--surface);
		cursor: pointer;
	}

	.card-field-toggle {
		display: flex;
		align-items: center;
		gap: 8px;
		font-size: 13px;
		padding: 6px 0;
		cursor: pointer;
	}

	.employee-list {
		display: flex;
		flex-direction: column;
		gap: 8px;
	}

	.employee-row-body {
		display: flex;
		align-items: center;
		gap: 14px;
		flex-wrap: wrap;
	}

	.employee-identity {
		display: flex;
		align-items: center;
		gap: 10px;
		flex: 1;
		min-width: 200px;
	}

	.employee-name-block {
		display: flex;
		flex-direction: column;
		min-width: 0;
	}

	.employee-name {
		font-size: 13.5px;
		font-weight: 600;
		color: var(--text);
		text-decoration: none;
	}

	.employee-name:hover {
		color: var(--primary-dark);
		text-decoration: underline;
	}

	.employee-meta {
		font-size: 11.5px;
		color: var(--muted);
		text-transform: capitalize;
	}

	.employee-badges {
		display: flex;
		align-items: center;
		gap: 6px;
		flex-wrap: wrap;
	}

	.employee-edit-btn {
		flex: 0 0 auto;
	}

	.modal-extra-actions {
		display: flex;
		flex-wrap: wrap;
		justify-content: flex-start;
		align-items: center;
		gap: 8px;
		margin-top: 14px;
		padding-top: 14px;
		border-top: 1px solid var(--border-2);
	}

	.danger-zone {
		margin-top: 14px;
		padding-top: 14px;
		border-top: 1px solid var(--border-2);
	}

	.reset-password-panel {
		margin-top: 12px;
		padding-top: 12px;
		border-top: 1px solid var(--border-2);
	}

	.cred-row {
		display: flex;
		align-items: center;
		gap: 10px;
	}

	.cred-label {
		font-size: 12px;
		color: var(--muted);
		width: 70px;
		flex: 0 0 auto;
	}

	.cred-value {
		font-size: 13px;
		background: var(--surface-2);
		padding: 3px 8px;
		border-radius: var(--radius-sm);
	}

	@media (max-width: 640px) {
		.employee-row-body {
			flex-direction: column;
			align-items: stretch;
		}

		.employee-badges {
			padding-left: 46px;
		}

		.employee-edit-btn {
			width: 100%;
		}
	}
</style>
