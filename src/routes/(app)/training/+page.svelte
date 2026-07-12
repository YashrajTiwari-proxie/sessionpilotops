<script lang="ts">
	import EmptyState from '$lib/components/EmptyState.svelte';
	import type { PageData } from './$types';

	let { data }: { data: PageData } = $props();
</script>

<svelte:head>
	<title>Training - SessionPilot OPS</title>
</svelte:head>

<div class="page-header">
	<div>
		<h1 class="page-title">Training</h1>
		<p class="page-sub">Courses assigned to your job role, with progress tracking.</p>
	</div>
	{#if data.canManage}
		<a class="btn btn-primary" href="/training/new">+ New course</a>
	{/if}
</div>

<p class="section-label" style="margin-bottom: 8px;">My Courses</p>
{#if data.myCourses.length === 0}
	<div class="card" style="min-height: 90px; position: relative; margin-bottom: 24px;">
		<EmptyState message="No courses assigned to your job role yet." />
	</div>
{:else}
	<div class="card-grid" style="margin-bottom: 24px;">
		{#each data.myCourses as course (course.id)}
			<a href={`/training/${course.id}`} class="card" style="text-decoration: none; color: inherit;">
				<div class="card-header"><span class="card-title">{course.title}</span></div>
				<div class="card-body">
					{#if course.description}
						<p style="font-size: 12px; color: var(--muted); margin-bottom: 10px;">{course.description}</p>
					{/if}
					<div style="height: 6px; background: var(--border); border-radius: 999px; overflow: hidden; margin-bottom: 6px;">
						<div
							style="height: 100%; background: var(--primary); width: {course.totalLessons > 0 ? (course.completedLessons / course.totalLessons) * 100 : 0}%;"
						></div>
					</div>
					<p class="stat-label">{course.completedLessons}/{course.totalLessons} lessons complete</p>
				</div>
			</a>
		{/each}
	</div>
{/if}

{#if data.canManage}
	<p class="section-label" style="margin-bottom: 8px;">All Courses</p>
	{#if data.allCourses.length === 0}
		<div class="card" style="min-height: 90px; position: relative;">
			<EmptyState message="No courses yet. Create one above." />
		</div>
	{:else}
		<div class="card-grid">
			{#each data.allCourses as course (course.id)}
				<a href={`/training/${course.id}`} class="card" style="text-decoration: none; color: inherit;">
					<div class="card-header"><span class="card-title">{course.title}</span></div>
					<div class="card-body">
						{#if course.description}
							<p style="font-size: 12px; color: var(--muted);">{course.description}</p>
						{/if}
					</div>
				</a>
			{/each}
		</div>
	{/if}
{/if}
