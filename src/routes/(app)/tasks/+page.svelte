<script lang="ts">
	import { enhance } from '$app/forms';
	import EmptyState from '$lib/components/EmptyState.svelte';
	import Modal from '$lib/components/Modal.svelte';
	import type { ActionData, PageData } from './$types';

	let { data, form }: { data: PageData; form: ActionData } = $props();
	let showForm = $state(false);
	let addingSubtaskFor = $state<string | null>(null);

	function statusVariant(status: string) {
		if (status === 'completed') return 'success';
		if (status === 'overdue') return 'danger';
		return 'muted';
	}
</script>

<svelte:head>
	<title>Tasks - SessionPilot OPS</title>
</svelte:head>

<div class="page-header">
	<div>
		<h1 class="page-title">Tasks</h1>
		<p class="page-sub">Assign work, set deadlines, and track completion.</p>
	</div>
	{#if data.canManage}
		<button class="btn btn-primary" onclick={() => (showForm = !showForm)}>{showForm ? 'Cancel' : '+ New task'}</button>
	{/if}
</div>

{#if form?.error}
	<p class="field-error" style="margin-bottom: 14px;">{form.error}</p>
{/if}

<Modal open={showForm} title="New Task" onClose={() => (showForm = false)}>
	<form
		method="POST"
		action="?/createTask"
		use:enhance={() => {
			return async ({ update }) => {
				await update();
				showForm = false;
			};
		}}
	>
		<div class="field">
			<label class="field-label" for="title">Title</label>
			<input class="field-input" id="title" name="title" required />
		</div>
		<div class="field">
			<label class="field-label" for="description">Description</label>
			<textarea class="field-textarea" id="description" name="description"></textarea>
		</div>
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
				<label class="field-label" for="priority">Priority</label>
				<select class="field-select" id="priority" name="priority">
					<option value="low">Low</option>
					<option value="medium" selected>Medium</option>
					<option value="high">High</option>
					<option value="urgent">Urgent</option>
				</select>
			</div>
		</div>
		<div style="display: flex; gap: 10px;">
			<div class="field" style="flex: 1;">
				<label class="field-label" for="deadline">Deadline</label>
				<input class="field-input" type="datetime-local" id="deadline" name="deadline" />
			</div>
			<div class="field" style="flex: 1;">
				<label class="field-label" for="category">Category</label>
				<input class="field-input" id="category" name="category" placeholder="e.g. Kitchen" />
			</div>
		</div>
		<button class="btn btn-primary" style="margin-top: 10px;" type="submit">Create task</button>
	</form>
</Modal>

{#if data.tasks.length === 0}
	<div class="card" style="min-height: 100px; position: relative;">
		<EmptyState message="No tasks yet." />
	</div>
{:else}
	<div style="display: flex; flex-direction: column; gap: 8px;">
		{#each data.tasks as task (task.id)}
			{@const subtaskDone = task.subtasks.filter((s: { status: string }) => s.status === 'completed').length}
			<div class="card">
				<div class="card-body" style="display: flex; justify-content: space-between; align-items: center; gap: 12px; flex-wrap: wrap;">
					<div>
						<p style="font-size: 13px; font-weight: 500;">
							{task.title}
							{#if task.subtasks.length > 0}
								<span class="badge muted" style="margin-left: 6px;">{subtaskDone}/{task.subtasks.length} subtasks</span>
							{/if}
						</p>
						<p style="font-size: 11px; color: var(--muted); margin-top: 2px;">
							{#if task.assigned_to}
								<a href={`/employees/${task.assigned_to}`} style="color: inherit;">{task.profiles?.full_name ?? 'Unassigned'}</a>
							{:else}
								Unassigned
							{/if}
							{#if task.deadline} · due {new Date(task.deadline).toLocaleString()}{/if}
							{#if task.category} · {task.category}{/if}
						</p>
					</div>
					<div style="display: flex; align-items: center; gap: 8px;">
						<span class="badge muted">{task.priority}</span>
						<span class="badge {statusVariant(task.status)}">{task.status}</span>
						{#if task.status !== 'completed'}
							<form method="POST" action="?/updateStatus" use:enhance>
								<input type="hidden" name="id" value={task.id} />
								<input type="hidden" name="status" value="completed" />
								<button class="btn btn-ghost" type="submit">Mark done</button>
							</form>
						{/if}
						{#if data.canManage}
							<form method="POST" action="?/deleteTask" use:enhance>
								<input type="hidden" name="id" value={task.id} />
								<button class="btn btn-ghost icon-btn" title="Delete" type="submit">
									<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
										<path d="M3 6h18M8 6V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2m3 0v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6h14z" />
									</svg>
								</button>
							</form>
						{/if}
					</div>
				</div>

				{#if task.subtasks.length > 0 || data.canManage}
					<div class="subtask-block">
						{#each task.subtasks as sub (sub.id)}
							<div class="subtask-row">
								<span class="subtask-connector"></span>
								<span style="font-size: 12.5px; flex: 1;" class:subtask-done={sub.status === 'completed'}>{sub.title}</span>
								<span class="badge {statusVariant(sub.status)}" style="font-size: 10px;">{sub.status}</span>
								{#if sub.status !== 'completed'}
									<form method="POST" action="?/updateStatus" use:enhance>
										<input type="hidden" name="id" value={sub.id} />
										<input type="hidden" name="status" value="completed" />
										<button class="btn btn-ghost" style="height: 24px; font-size: 11px; padding: 0 8px;" type="submit">Done</button>
									</form>
								{/if}
								{#if data.canManage}
									<form method="POST" action="?/deleteTask" use:enhance>
										<input type="hidden" name="id" value={sub.id} />
										<button class="btn btn-ghost icon-btn" style="width: 24px; height: 24px;" title="Delete" type="submit">
											<svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
												<path d="M18 6L6 18M6 6l12 12" />
											</svg>
										</button>
									</form>
								{/if}
							</div>
						{/each}

						{#if data.canManage}
							{#if addingSubtaskFor === task.id}
								<form
									method="POST"
									action="?/createTask"
									class="subtask-add-form"
									use:enhance={() => {
										return async ({ update }) => {
											await update();
											addingSubtaskFor = null;
										};
									}}
								>
									<span class="subtask-connector"></span>
									<input type="hidden" name="parentTaskId" value={task.id} />
									<input type="hidden" name="priority" value="medium" />
									<input class="field-input" style="flex: 1; height: 26px; font-size: 12px;" name="title" placeholder="Subtask title..." required />
									<button class="btn btn-primary" style="height: 26px; font-size: 11px;" type="submit">Add</button>
									<button class="btn btn-ghost" style="height: 26px; font-size: 11px;" type="button" onclick={() => (addingSubtaskFor = null)}>Cancel</button>
								</form>
							{:else}
								<button class="subtask-add-link" onclick={() => (addingSubtaskFor = task.id)}>+ Add subtask</button>
							{/if}
						{/if}
					</div>
				{/if}
			</div>
		{/each}
	</div>
{/if}

<style>
	.subtask-block {
		border-top: 1px solid var(--border-2);
		padding: 8px 14px 10px 30px;
		display: flex;
		flex-direction: column;
		gap: 6px;
	}

	.subtask-row {
		display: flex;
		align-items: center;
		gap: 8px;
	}

	.subtask-connector {
		width: 10px;
		height: 1px;
		background: var(--border);
		flex: 0 0 auto;
	}

	.subtask-done {
		color: var(--muted-2);
		text-decoration: line-through;
	}

	.subtask-add-form {
		display: flex;
		align-items: center;
		gap: 6px;
	}

	.subtask-add-link {
		align-self: flex-start;
		background: none;
		border: none;
		cursor: pointer;
		color: var(--muted);
		font-size: 11.5px;
		font-weight: 600;
		padding: 2px 0;
	}

	.subtask-add-link:hover {
		color: var(--primary-dark);
	}
</style>
