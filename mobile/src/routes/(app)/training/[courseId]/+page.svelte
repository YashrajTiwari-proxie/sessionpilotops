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

<a href="/training" class="back-link">← Training</a>

{#if loading}
	<p class="empty-state">Loading…</p>
{:else if data}
	<div class="page-header">
		<div>
			<h1 class="page-title">{data.course.title}</h1>
			{#if data.course.description}<p class="page-sub">{data.course.description}</p>{/if}
		</div>
	</div>

	<div class="card">
		{#each data.lessons as lesson (lesson.id)}
			<div class="list-row">
				<div>
					<p class="row-title">{lesson.title}</p>
					<a class="row-meta" style="color: var(--primary-dark);" href={lesson.video_url} target="_blank" rel="noreferrer">Watch video</a>
				</div>
				<button class="check" class:done={isComplete(lesson.id)} disabled={busyId === lesson.id} onclick={() => toggle(lesson)} aria-label="Toggle complete">
					{#if isComplete(lesson.id)}✓{/if}
				</button>
			</div>
		{/each}
	</div>
{/if}

<style>
	.check {
		width: 26px;
		height: 26px;
		border-radius: 999px;
		border: 1.5px solid var(--border);
		background: var(--surface);
		flex: 0 0 auto;
		color: #fff;
		display: flex;
		align-items: center;
		justify-content: center;
	}
	.check.done {
		background: var(--primary);
		border-color: var(--primary);
	}
	.check:disabled {
		opacity: 0.6;
	}
</style>
