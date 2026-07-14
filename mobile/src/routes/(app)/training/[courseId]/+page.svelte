<script lang="ts">
	import { page } from '$app/state';
	import { goto } from '$app/navigation';
	import { api } from '$lib/api';

	type Lesson = { id: string; title: string; video_url: string; sort_order: number };
	type CourseDetail = { course: { id: string; title: string; description: string | null }; lessons: Lesson[]; completedLessonIds: string[] };

	let data = $state<CourseDetail | null>(null);
	let loading = $state(true);
	let busyId = $state<string | null>(null);

	async function load() {
		loading = true;
		try {
			data = await api.get<CourseDetail>(`/api/mobile/training/${page.params.courseId}`);
		} catch {
			goto('/training');
		} finally {
			loading = false;
		}
	}

	$effect(() => {
		load();
	});

	function isComplete(lessonId: string) {
		return data?.completedLessonIds.includes(lessonId) ?? false;
	}

	async function toggle(lesson: Lesson) {
		busyId = lesson.id;
		try {
			await api.post(`/api/mobile/training/${page.params.courseId}`, { lessonId: lesson.id, complete: !isComplete(lesson.id) });
			await load();
		} finally {
			busyId = null;
		}
	}
</script>

<div class="screen">
	{#if loading}
		<p class="muted">Loading…</p>
	{:else if data}
		<h1>{data.course.title}</h1>
		{#if data.course.description}<p class="muted">{data.course.description}</p>{/if}

		<ul class="list">
			{#each data.lessons as lesson (lesson.id)}
				<li class="card row">
					<div class="body">
						<strong>{lesson.title}</strong>
						<a class="link" href={lesson.video_url} target="_blank" rel="noreferrer">Watch video</a>
					</div>
					<button class="check" class:done={isComplete(lesson.id)} disabled={busyId === lesson.id} onclick={() => toggle(lesson)} aria-label="Toggle complete">
						{#if isComplete(lesson.id)}✓{/if}
					</button>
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
	}
	.card.row {
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: 10px;
	}
	.body {
		display: flex;
		flex-direction: column;
		gap: 4px;
	}
	.link {
		font-size: 13px;
		color: var(--primary-dark, #111);
	}
	.muted {
		color: var(--muted-2, #888);
		font-size: 13px;
		margin: 0;
	}
	.check {
		width: 26px;
		height: 26px;
		border-radius: 999px;
		border: 1.5px solid var(--border, #ccc);
		background: var(--surface, #fff);
		flex: 0 0 auto;
		color: #fff;
		display: flex;
		align-items: center;
		justify-content: center;
	}
	.check.done {
		background: var(--primary, #111);
		border-color: var(--primary, #111);
	}
</style>
