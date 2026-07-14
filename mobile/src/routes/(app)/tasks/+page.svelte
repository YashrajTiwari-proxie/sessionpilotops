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

<div class="screen">
	<h1>Tasks</h1>

	{#if loading}
		<p class="muted">Loading…</p>
	{:else if tasks.length === 0}
		<p class="muted">No tasks assigned to you.</p>
	{:else}
		<ul class="list">
			{#each tasks as task (task.id)}
				<li class="card">
					<div class="row">
						<button class="check" class:done={task.status === 'completed'} disabled={busyId === task.id} onclick={() => toggle(task)} aria-label="Toggle complete">
							{#if task.status === 'completed'}✓{/if}
						</button>
						<div class="body">
							<strong class:strike={task.status === 'completed'}>{task.title}</strong>
							{#if task.description}<p class="muted">{task.description}</p>{/if}
							<span class="tag priority-{task.priority}">{task.priority}</span>
							{#if task.deadline}<span class="muted small">Due {new Date(task.deadline).toLocaleDateString()}</span>{/if}
						</div>
					</div>
					{#if task.subtasks.length > 0}
						<ul class="sublist">
							{#each task.subtasks as sub (sub.id)}
								<li class="row">
									<button class="check small" class:done={sub.status === 'completed'} disabled={busyId === sub.id} onclick={() => toggle(sub)} aria-label="Toggle complete">
										{#if sub.status === 'completed'}✓{/if}
									</button>
									<span class:strike={sub.status === 'completed'}>{sub.title}</span>
								</li>
							{/each}
						</ul>
					{/if}
				</li>
			{/each}
		</ul>
	{/if}
</div>

<style>
	.screen {
		display: flex;
		flex-direction: column;
		gap: 16px;
	}
	h1 {
		font-size: 20px;
		margin: 0;
	}
	.card {
		background: var(--surface, #fff);
		border: 1px solid var(--border, #eee);
		border-radius: var(--radius-sm, 10px);
		padding: 14px;
	}
	.list,
	.sublist {
		list-style: none;
		margin: 0;
		padding: 0;
		display: flex;
		flex-direction: column;
		gap: 8px;
	}
	.sublist {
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
		border-radius: 6px;
		border: 1.5px solid var(--border, #ccc);
		background: var(--surface, #fff);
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
		background: var(--primary, #111);
		border-color: var(--primary, #111);
	}
	.strike {
		text-decoration: line-through;
		color: var(--muted-2, #888);
	}
	.muted {
		color: var(--muted-2, #888);
		font-size: 13px;
		margin: 0;
	}
	.muted.small {
		font-size: 11px;
	}
	.tag {
		display: inline-block;
		font-size: 11px;
		font-weight: 600;
		padding: 2px 8px;
		border-radius: 999px;
		background: var(--surface-2, #eee);
		color: var(--text-2, #444);
		width: fit-content;
	}
	.tag.priority-urgent,
	.tag.priority-high {
		background: var(--danger-soft, #fbdcd7);
		color: var(--danger, #c0392b);
	}
</style>
