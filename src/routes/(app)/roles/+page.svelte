<script lang="ts">
	import { enhance } from '$app/forms';
	import EmptyState from '$lib/components/EmptyState.svelte';
	import Modal from '$lib/components/Modal.svelte';
	import type { ActionData, PageData } from './$types';

	let { data, form }: { data: PageData; form: ActionData } = $props();

	let showJobRoleForm = $state(false);
	let showResponsibilityForm = $state(false);
</script>

<svelte:head>
	<title>Roles & Responsibilities - SessionPilot OPS</title>
</svelte:head>

<div class="page-header">
	<div>
		<h1 class="page-title">Roles & Responsibilities</h1>
		<p class="page-sub">Define job roles and the checklists, tasks, and courses that come with them.</p>
	</div>
</div>

{#if form?.error}
	<p class="field-error" style="margin-bottom: 14px;">{form.error}</p>
{/if}

<div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 8px;">
	<p class="section-label">Job Roles</p>
	<button class="btn btn-ghost" onclick={() => (showJobRoleForm = !showJobRoleForm)}>{showJobRoleForm ? 'Cancel' : '+ New job role'}</button>
</div>

<Modal open={showJobRoleForm} title="New Job Role" onClose={() => (showJobRoleForm = false)}>
	<form
		method="POST"
		action="?/createJobRole"
		use:enhance={() => {
			return async ({ update }) => {
				await update();
				showJobRoleForm = false;
			};
		}}
	>
		<div class="field">
			<label class="field-label" for="jobRoleName">Name</label>
			<input class="field-input" id="jobRoleName" name="name" placeholder="e.g. Line Cook" required />
		</div>
		<button class="btn btn-primary" style="margin-top: 10px;" type="submit">Create job role</button>
	</form>
</Modal>

{#if data.jobRoles.length === 0}
	<div class="card" style="min-height: 90px; position: relative; margin-bottom: 24px;">
		<EmptyState message="No job roles yet. Create one above (e.g. Line Cook, Cashier)." />
	</div>
{:else}
	<div style="display: flex; flex-direction: column; gap: 10px; margin-bottom: 24px;">
		{#each data.jobRoles as role (role.id)}
			{@const linkedIds = new Set(role.job_role_responsibilities.map((r: { responsibility_id: string }) => r.responsibility_id))}
			{@const available = data.responsibilities.filter((r) => !linkedIds.has(r.id))}
			<div class="card">
				<div class="card-header">
					<span class="card-title">{role.name}</span>
					<form method="POST" action="?/deleteJobRole" use:enhance>
						<input type="hidden" name="id" value={role.id} />
						<button class="btn btn-ghost icon-btn" title="Delete role" type="submit">
							<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
								<path d="M3 6h18M8 6V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2m3 0v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6h14z" />
							</svg>
						</button>
					</form>
				</div>
				<div class="card-body">
					<div style="display: flex; flex-wrap: wrap; gap: 6px; margin-bottom: 8px;">
						{#each role.job_role_responsibilities as link}
							<span class="badge muted" style="display: inline-flex; align-items: center; gap: 4px;">
								{link.responsibilities?.name}
								<form method="POST" action="?/unlinkResponsibility" use:enhance style="display: inline;">
									<input type="hidden" name="jobRoleId" value={role.id} />
									<input type="hidden" name="responsibilityId" value={link.responsibility_id} />
									<button type="submit" style="background: none; border: none; cursor: pointer; color: inherit; padding: 0; font-size: 11px;">✕</button>
								</form>
							</span>
						{:else}
							<span style="font-size: 12px; color: var(--muted-2);">No responsibilities linked yet.</span>
						{/each}
					</div>
					{#if available.length > 0}
						<form method="POST" action="?/linkResponsibility" use:enhance style="display: flex; gap: 8px;">
							<input type="hidden" name="jobRoleId" value={role.id} />
							<select class="field-select" name="responsibilityId" required>
								<option value="">Add responsibility...</option>
								{#each available as r}
									<option value={r.id}>{r.name}</option>
								{/each}
							</select>
							<button class="btn btn-ghost" type="submit">Add</button>
						</form>
					{/if}
				</div>
			</div>
		{/each}
	</div>
{/if}

<div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 8px;">
	<p class="section-label">Responsibilities</p>
	<button class="btn btn-ghost" onclick={() => (showResponsibilityForm = !showResponsibilityForm)}>{showResponsibilityForm ? 'Cancel' : '+ New responsibility'}</button>
</div>

<Modal open={showResponsibilityForm} title="New Responsibility" onClose={() => (showResponsibilityForm = false)}>
	<form
		method="POST"
		action="?/createResponsibility"
		use:enhance={() => {
			return async ({ update }) => {
				await update();
				showResponsibilityForm = false;
			};
		}}
	>
		<div class="field">
			<label class="field-label" for="respName">Name</label>
			<input class="field-input" id="respName" name="name" placeholder="e.g. Food Safety Compliance" required />
		</div>
		<div class="field">
			<label class="field-label" for="respDescription">Description</label>
			<textarea class="field-textarea" id="respDescription" name="description"></textarea>
		</div>
		<button class="btn btn-primary" style="margin-top: 10px;" type="submit">Create responsibility</button>
	</form>
</Modal>

{#if data.responsibilities.length === 0}
	<div class="card" style="min-height: 90px; position: relative;">
		<EmptyState message="No responsibilities yet. Create one above, then attach checklists, tasks, and courses to it." />
	</div>
{:else}
	<div style="display: flex; flex-direction: column; gap: 10px;">
		{#each data.responsibilities as resp (resp.id)}
			{@const linkedChecklistIds = new Set(resp.responsibility_checklists.map((c: { checklist_id: string }) => c.checklist_id))}
			{@const linkedTaskIds = new Set(resp.responsibility_task_templates.map((t: { task_template_id: string }) => t.task_template_id))}
			{@const linkedCourseIds = new Set(resp.responsibility_courses.map((c: { course_id: string }) => c.course_id))}
			{@const availableChecklists = data.allChecklists.filter((c) => !linkedChecklistIds.has(c.id))}
			{@const availableTasks = data.allTaskTemplates.filter((t) => !linkedTaskIds.has(t.id))}
			{@const availableCourses = data.allCourses.filter((c) => !linkedCourseIds.has(c.id))}
			<div class="card">
				<div class="card-header">
					<span class="card-title">{resp.name}</span>
					<form method="POST" action="?/deleteResponsibility" use:enhance>
						<input type="hidden" name="id" value={resp.id} />
						<button class="btn btn-ghost icon-btn" title="Delete responsibility" type="submit">
							<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
								<path d="M3 6h18M8 6V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2m3 0v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6h14z" />
							</svg>
						</button>
					</form>
				</div>
				<div class="card-body" style="display: flex; flex-direction: column; gap: 14px;">
					{#if resp.description}
						<p style="font-size: 12px; color: var(--muted);">{resp.description}</p>
					{/if}

					<div>
						<p class="stat-label" style="margin-bottom: 4px;">Checklists</p>
						<div style="display: flex; flex-wrap: wrap; gap: 6px; margin-bottom: 6px;">
							{#each resp.responsibility_checklists as link}
								<span class="badge muted" style="display: inline-flex; align-items: center; gap: 4px;">
									{link.checklists?.title}
									<form method="POST" action="?/unlinkChecklist" use:enhance style="display: inline;">
										<input type="hidden" name="responsibilityId" value={resp.id} />
										<input type="hidden" name="checklistId" value={link.checklist_id} />
										<button type="submit" style="background: none; border: none; cursor: pointer; color: inherit; padding: 0; font-size: 11px;">✕</button>
									</form>
								</span>
							{/each}
						</div>
						{#if availableChecklists.length > 0}
							<form method="POST" action="?/linkChecklist" use:enhance style="display: flex; gap: 8px;">
								<input type="hidden" name="responsibilityId" value={resp.id} />
								<select class="field-select" name="checklistId" required>
									<option value="">Add checklist...</option>
									{#each availableChecklists as c}
										<option value={c.id}>{c.title}</option>
									{/each}
								</select>
								<button class="btn btn-ghost" type="submit">Add</button>
							</form>
						{/if}
					</div>

					<div>
						<p class="stat-label" style="margin-bottom: 4px;">Tasks</p>
						<div style="display: flex; flex-wrap: wrap; gap: 6px; margin-bottom: 6px;">
							{#each resp.responsibility_task_templates as link}
								<span class="badge muted" style="display: inline-flex; align-items: center; gap: 4px;">
									{link.task_templates?.title}
									<form method="POST" action="?/unlinkTaskTemplate" use:enhance style="display: inline;">
										<input type="hidden" name="responsibilityId" value={resp.id} />
										<input type="hidden" name="taskTemplateId" value={link.task_template_id} />
										<button type="submit" style="background: none; border: none; cursor: pointer; color: inherit; padding: 0; font-size: 11px;">✕</button>
									</form>
								</span>
							{/each}
						</div>
						<form method="POST" action="?/linkTaskTemplate" use:enhance style="display: flex; gap: 8px; flex-wrap: wrap;">
							<input type="hidden" name="responsibilityId" value={resp.id} />
							{#if availableTasks.length > 0}
								<select class="field-select" name="taskTemplateId">
									<option value="">Existing task...</option>
									{#each availableTasks as t}
										<option value={t.id}>{t.title}</option>
									{/each}
								</select>
							{/if}
							<input class="field-input" name="newTaskTitle" placeholder="or type a new task title" />
							<button class="btn btn-ghost" type="submit">Add</button>
						</form>
					</div>

					<div>
						<p class="stat-label" style="margin-bottom: 4px;">Courses</p>
						<div style="display: flex; flex-wrap: wrap; gap: 6px; margin-bottom: 6px;">
							{#each resp.responsibility_courses as link}
								<span class="badge muted" style="display: inline-flex; align-items: center; gap: 4px;">
									{link.courses?.title}
									<form method="POST" action="?/unlinkCourse" use:enhance style="display: inline;">
										<input type="hidden" name="responsibilityId" value={resp.id} />
										<input type="hidden" name="courseId" value={link.course_id} />
										<button type="submit" style="background: none; border: none; cursor: pointer; color: inherit; padding: 0; font-size: 11px;">✕</button>
									</form>
								</span>
							{/each}
						</div>
						{#if availableCourses.length > 0}
							<form method="POST" action="?/linkCourse" use:enhance style="display: flex; gap: 8px;">
								<input type="hidden" name="responsibilityId" value={resp.id} />
								<select class="field-select" name="courseId" required>
									<option value="">Add course...</option>
									{#each availableCourses as c}
										<option value={c.id}>{c.title}</option>
									{/each}
								</select>
								<button class="btn btn-ghost" type="submit">Add</button>
							</form>
						{:else if data.allCourses.length === 0}
							<span class="field-hint">No courses yet - create one on the Training page.</span>
						{/if}
					</div>
				</div>
			</div>
		{/each}
	</div>
{/if}
