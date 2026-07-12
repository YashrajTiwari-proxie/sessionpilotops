<script lang="ts">
	import { enhance } from '$app/forms';
	import type { ActionData } from './$types';

	let { form }: { form: ActionData } = $props();

	let lessons = $state<{ title: string; video_url: string }[]>([{ title: '', video_url: '' }]);
	let lessonsJson = $derived(JSON.stringify(lessons));

	function addLesson() {
		lessons = [...lessons, { title: '', video_url: '' }];
	}

	function removeLesson(index: number) {
		lessons = lessons.filter((_, i) => i !== index);
	}
</script>

<svelte:head>
	<title>New Course - SessionPilot OPS</title>
</svelte:head>

<a href="/training" class="back-link">&larr; Back to training</a>

<h1 class="page-title" style="margin-bottom: 20px;">New Course</h1>

{#if form?.error}
	<p class="field-error" style="margin-bottom: 14px;">{form.error}</p>
{/if}

<div class="card" style="max-width: 640px; margin: 0 auto;">
	<div class="card-body">
		<form method="POST" use:enhance>
			<div class="field">
				<label class="field-label" for="title">Title</label>
				<input class="field-input" id="title" name="title" placeholder="e.g. Food Safety Basics" required />
			</div>
			<div class="field">
				<label class="field-label" for="description">Description</label>
				<textarea class="field-textarea" id="description" name="description"></textarea>
			</div>

			<p class="section-label" style="margin: 16px 0 8px;">Lessons</p>
			<div style="display: flex; flex-direction: column; gap: 8px;">
				{#each lessons as lesson, i}
					<div style="display: flex; gap: 8px; align-items: flex-end;">
						<div class="field" style="flex: 1;">
							<label class="field-label" for={`lesson-title-${i}`}>Lesson {i + 1} title</label>
							<input class="field-input" id={`lesson-title-${i}`} bind:value={lesson.title} placeholder="e.g. Handwashing procedure" />
						</div>
						<div class="field" style="flex: 1;">
							<label class="field-label" for={`lesson-url-${i}`}>Video URL</label>
							<input class="field-input" id={`lesson-url-${i}`} bind:value={lesson.video_url} placeholder="YouTube, Vimeo, or direct video link" />
						</div>
						<button class="btn btn-ghost icon-btn" type="button" title="Remove" onclick={() => removeLesson(i)}>
							<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M18 6L6 18M6 6l12 12" /></svg>
						</button>
					</div>
				{/each}
			</div>
			<button class="btn btn-ghost" style="margin-top: 8px;" type="button" onclick={addLesson}>+ Add lesson</button>

			<input type="hidden" name="lessonsJson" value={lessonsJson} />

			<button class="btn btn-primary" style="margin-top: 16px;" type="submit">Create course</button>
		</form>
	</div>
</div>
