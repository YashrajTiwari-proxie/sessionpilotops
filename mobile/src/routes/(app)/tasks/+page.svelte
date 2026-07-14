<script lang="ts">
	import { api } from '$lib/api';

	type Task = {
		id: string;
		title: string;
		description: string | null;
		priority: 'low' | 'medium' | 'high' | 'urgent';
		deadline: string | null;
		status: 'pending' | 'completed' | 'overdue';
		subtasks: Task[];
	};

	let tasks = $state<Task[]>([]);
	let loading = $state(true);
	let busyId = $state<string | null>(null);

	async function load() {
		loading = true;
		try {
			const data = await api.get<{ tasks: Task[] }>('/api/mobile/tasks');
			tasks = data.tasks;
		} finally {
			loading = false;
		}
	}

	$effect(() => {
		load();
	});

	async function toggle(task: Task) {
		busyId = task.id;
		try {
			await api.post('/api/mobile/tasks', { id: task.id, status: task.status === 'completed' ? 'pending' : 'completed' });
			await load();
		} finally {
			busyId = null;
		}
	}
</script>

<div class="page-header">
	<div>
		<h1 class="page-title">Tasks</h1>
	</div>
</div>

{#if loading}
	<p class="empty-state">Loading…</p>
{:else if tasks.length === 0}
	<p class="empty-state">No tasks assigned to you.</p>
{:else}
	<div class="list">
		{#each tasks as task (task.id)}
			<div class="card">
				<div class="card-body">
					<div class="row">
						<button class="check" class:done={task.status === 'completed'} disabled={busyId === task.id} onclick={() => toggle(task)} aria-label="Toggle complete">
							{#if task.status === 'completed'}✓{/if}
						</button>
						<div class="body">
							<p class="row-title" class:strike={task.status === 'completed'}>{task.title}</p>
							{#if task.description}<p class="row-meta">{task.description}</p>{/if}
							<span class="badge {task.priority === 'urgent' || task.priority === 'high' ? 'danger' : 'muted'}">{task.priority}</span>
							{#if task.deadline}<span class="row-meta">Due {new Date(task.deadline).toLocaleDateString()}</span>{/if}
						</div>
					</div>
					{#if task.subtasks.length > 0}
						<div class="sublist">
							{#each task.subtasks as sub (sub.id)}
								<div class="row">
									<button class="check small" class:done={sub.status === 'completed'} disabled={busyId === sub.id} onclick={() => toggle(sub)} aria-label="Toggle complete">
										{#if sub.status === 'completed'}✓{/if}
									</button>
									<span class="row-title" class:strike={sub.status === 'completed'}>{sub.title}</span>
								</div>
							{/each}
						</div>
					{/if}
				</div>
			</div>
		{/each}
	</div>
{/if}

<style>
	.list {
		display: flex;
		flex-direction: column;
		gap: 10px;
	}
	.sublist {
		display: flex;
		flex-direction: column;
		gap: 8px;
		margin-top: 10px;
		margin-left: 34px;
	}
	.row {
		display: flex;
		align-items: flex-start;
		gap: 10px;
	}
	.body {
		display: flex;
		flex-direction: column;
		gap: 4px;
	}
	.check {
		width: 22px;
		height: 22px;
		border-radius: var(--radius-xs);
		border: 1.5px solid var(--border);
		background: var(--surface);
		flex: 0 0 auto;
		font-size: 13px;
		color: #fff;
		display: flex;
		align-items: center;
		justify-content: center;
	}
	.check.small {
		width: 18px;
		height: 18px;
	}
	.check.done {
		background: var(--primary);
		border-color: var(--primary);
	}
	.check:disabled {
		opacity: 0.6;
	}
	.strike {
		text-decoration: line-through;
		color: var(--muted-2);
	}
</style>
