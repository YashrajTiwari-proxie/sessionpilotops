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

<div class="page-header">
	<div>
		<h1 class="page-title">Training</h1>
	</div>
</div>

{#if loading}
	<p class="empty-state">Loading…</p>
{:else if courses.length === 0}
	<p class="empty-state">No courses assigned to you yet.</p>
{:else}
	<div class="list">
		{#each courses as course (course.id)}
			<a class="card course-card" href={`/training/${course.id}`}>
				<div class="card-body">
					<p class="row-title" style="margin-bottom: 5px;">{course.title}</p>
					{#if course.description}<p class="row-meta" style="margin-bottom: 8px;">{course.description}</p>{/if}
					<div class="progress" style="margin-bottom: 3px;">
						<span style={`width: ${course.totalLessons ? (course.completedLessons / course.totalLessons) * 100 : 0}%`}></span>
					</div>
					<p class="row-meta">{course.completedLessons}/{course.totalLessons} lessons</p>
				</div>
			</a>
		{/each}
	</div>
{/if}

<style>
	.list {
		display: flex;
		flex-direction: column;
		gap: 10px;
	}
	.course-card {
		text-decoration: none;
		color: inherit;
	}
</style>
