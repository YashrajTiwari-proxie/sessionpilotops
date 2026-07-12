<script lang="ts">
	import { enhance } from '$app/forms';
	import { toEmbeddable } from '$lib/video';
	import type { ActionData, PageData } from './$types';

	let { data, form }: { data: PageData; form: ActionData } = $props();

	let selectedLessonId = $state(data.lessons[0]?.id ?? null);
	let showAddLesson = $state(false);

	let selectedLesson = $derived(data.lessons.find((l) => l.id === selectedLessonId) ?? data.lessons[0] ?? null);
	let embed = $derived(selectedLesson ? toEmbeddable(selectedLesson.video_url) : null);
	let completedIds = $derived(new Set(data.completedLessonIds));
	let completedCount = $derived(data.lessons.filter((l) => completedIds.has(l.id)).length);

	function selectLesson(id: string) {
		selectedLessonId = id;
	}
</script>

<svelte:head>
	<title>{data.course.title} - SessionPilot OPS</title>
</svelte:head>

<a href="/training" class="back-link">&larr; Back to training</a>

<div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 4px; flex-wrap: wrap; gap: 8px;">
	<h1 class="page-title">{data.course.title}</h1>
	{#if data.canManage}
		<form method="POST" action="?/deleteCourse" use:enhance>
			<input type="hidden" name="id" value={data.course.id} />
			<button class="btn btn-ghost" type="submit">Delete course</button>
		</form>
	{/if}
</div>
{#if data.course.description}
	<p style="font-size: 12px; color: var(--muted); margin-bottom: 16px;">{data.course.description}</p>
{/if}

{#if form?.error}
	<p class="field-error" style="margin-bottom: 14px;">{form.error}</p>
{/if}

<div style="height: 6px; background: var(--border); border-radius: 999px; overflow: hidden; margin-bottom: 16px; max-width: 400px;">
	<div style="height: 100%; background: var(--primary); width: {data.lessons.length > 0 ? (completedCount / data.lessons.length) * 100 : 0}%;"></div>
</div>

{#if data.lessons.length === 0}
	<div class="card" style="min-height: 100px; position: relative;">
		<p style="font-size: 13px; color: var(--muted-2); position: absolute; inset: 0; display: flex; align-items: center; justify-content: center;">
			No lessons yet.
		</p>
	</div>
{:else}
	<div class="course-layout">
		<nav class="lesson-list">
			{#each data.lessons as lesson (lesson.id)}
				<button class="lesson-item" class:active={lesson.id === selectedLesson?.id} onclick={() => selectLesson(lesson.id)}>
					<span class="lesson-check" class:done={completedIds.has(lesson.id)}>
						{#if completedIds.has(lesson.id)}✓{/if}
					</span>
					<span>{lesson.title}</span>
				</button>
				{#if data.canManage}
					<form method="POST" action="?/deleteLesson" use:enhance style="padding: 0 12px 6px;">
						<input type="hidden" name="id" value={lesson.id} />
						<button class="btn btn-ghost" style="font-size: 11px; height: 22px; padding: 0 8px;" type="submit">Remove lesson</button>
					</form>
				{/if}
			{/each}

			{#if data.canManage}
				<div style="padding: 8px 12px;">
					<button class="btn btn-ghost full-width" type="button" onclick={() => (showAddLesson = !showAddLesson)}>{showAddLesson ? 'Cancel' : '+ Add lesson'}</button>
					{#if showAddLesson}
						<form
							method="POST"
							action="?/addLesson"
							use:enhance={() => {
								return async ({ update }) => {
									await update();
									showAddLesson = false;
								};
							}}
							style="margin-top: 8px; display: flex; flex-direction: column; gap: 6px;"
						>
							<input class="field-input" name="title" placeholder="Lesson title" required />
							<input class="field-input" name="videoUrl" placeholder="Video URL" required />
							<button class="btn btn-primary full-width" type="submit">Add</button>
						</form>
					{/if}
				</div>
			{/if}
		</nav>

		<div class="lesson-main">
			{#if selectedLesson && embed}
				<div class="video-frame">
					{#if embed.kind === 'iframe'}
						<iframe src={embed.src} title={selectedLesson.title} allow="accelerometer; autoplay; encrypted-media; gyroscope; picture-in-picture" allowfullscreen></iframe>
					{:else}
						<!-- svelte-ignore a11y_media_has_caption -->
						<video src={embed.src} controls></video>
					{/if}
				</div>
				<h2 style="font-size: 14px; font-weight: 600; margin: 12px 0 8px;">{selectedLesson.title}</h2>
				{#if completedIds.has(selectedLesson.id)}
					<form method="POST" action="?/unmarkComplete" use:enhance>
						<input type="hidden" name="lessonId" value={selectedLesson.id} />
						<button class="btn btn-ghost" type="submit">Mark as not complete</button>
					</form>
				{:else}
					<form method="POST" action="?/markComplete" use:enhance>
						<input type="hidden" name="lessonId" value={selectedLesson.id} />
						<button class="btn btn-primary" type="submit">Mark complete</button>
					</form>
				{/if}
			{/if}
		</div>
	</div>
{/if}

<style>
	.course-layout {
		display: flex;
		gap: 1px;
		background: var(--border);
		border-radius: var(--radius);
		overflow: hidden;
	}

	.lesson-list {
		width: 240px;
		flex: 0 0 auto;
		background: var(--surface);
		padding: 8px 0;
		display: flex;
		flex-direction: column;
	}

	.lesson-item {
		display: flex;
		align-items: center;
		gap: 8px;
		width: 100%;
		text-align: left;
		background: none;
		border: none;
		padding: 8px 12px;
		font-size: 13px;
		color: var(--text-2);
		cursor: pointer;
	}

	.lesson-item:hover,
	.lesson-item.active {
		background: var(--surface-2);
		color: var(--text);
	}

	.lesson-check {
		width: 16px;
		height: 16px;
		flex: 0 0 auto;
		border-radius: 50%;
		border: 1px solid var(--border);
		font-size: 10px;
		display: flex;
		align-items: center;
		justify-content: center;
		color: var(--primary-dark);
	}

	.lesson-check.done {
		background: var(--primary);
		border-color: var(--primary);
		color: var(--primary-text);
	}

	.lesson-main {
		flex: 1;
		min-width: 0;
		background: var(--surface);
		padding: 16px;
	}

	.video-frame {
		position: relative;
		width: 100%;
		padding-top: 56.25%;
		background: #000;
		border-radius: var(--radius-sm);
		overflow: hidden;
	}

	.video-frame iframe,
	.video-frame video {
		position: absolute;
		inset: 0;
		width: 100%;
		height: 100%;
		border: none;
	}

	@media (max-width: 720px) {
		.course-layout {
			flex-direction: column;
		}

		.lesson-list {
			width: 100%;
		}
	}
</style>
