<script lang="ts">
	import { api } from '$lib/api';

	type Course = {
		id: string;
		title: string;
		description: string | null;
		totalLessons: number;
		completedLessons: number;
	};

	let courses = $state<Course[]>([]);
	let loading = $state(true);

	async function load() {
		loading = true;
		try {
			const data = await api.get<{ myCourses: Course[] }>('/api/mobile/training');
			courses = data.myCourses;
		} finally {
			loading = false;
		}
	}

	$effect(() => {
		load();
	});
</script>

<div class="screen">
	<h1>Training</h1>

	{#if loading}
		<p class="muted">Loading…</p>
	{:else if courses.length === 0}
		<p class="muted">No courses assigned to you yet.</p>
	{:else}
		<ul class="list">
			{#each courses as course (course.id)}
				<li>
					<a class="card" href={`/training/${course.id}`}>
						<strong>{course.title}</strong>
						{#if course.description}<p class="muted">{course.description}</p>{/if}
						<div class="progress">
							<div class="progress-bar" style={`width: ${course.totalLessons ? (course.completedLessons / course.totalLessons) * 100 : 0}%`}></div>
						</div>
						<span class="muted small">{course.completedLessons}/{course.totalLessons} lessons complete</span>
					</a>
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
	.list {
		list-style: none;
		margin: 0;
		padding: 0;
		display: flex;
		flex-direction: column;
		gap: 8px;
	}
	.card {
		background: var(--surface, #fff);
		border: 1px solid var(--border, #eee);
		border-radius: var(--radius-sm, 10px);
		padding: 14px;
		display: flex;
		flex-direction: column;
		gap: 6px;
		text-decoration: none;
		color: var(--text, #111);
	}
	.muted {
		color: var(--muted-2, #888);
		font-size: 13px;
		margin: 0;
	}
	.muted.small {
		font-size: 11px;
	}
	.progress {
		height: 6px;
		border-radius: 999px;
		background: var(--surface-2, #eee);
		overflow: hidden;
	}
	.progress-bar {
		height: 100%;
		background: var(--primary, #111);
	}
</style>
