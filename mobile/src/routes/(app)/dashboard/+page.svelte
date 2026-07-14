<script lang="ts">
	import { api } from '$lib/api';
	import { auth } from '$lib/auth.svelte';
	import QrScanner from '$shared/components/QrScanner.svelte';

	type Task = { id: string; title: string; status: string; priority: string; deadline: string | null };
	type ChecklistRun = { id: string; due_at: string | null; checklists: { title: string } | { title: string }[] | null };
	type Announcement = { id: string; title: string; pinned: boolean; urgent: boolean; createdAt: string };
	type Course = { id: string; title: string; totalLessons: number; completedLessons: number };

	type DashboardData = {
		tasks: Task[];
		checklists: { overdue: ChecklistRun[]; dueToday: ChecklistRun[] };
		announcements: Announcement[];
		courses: Course[];
		attendance: {
			openRecord: { id: string; clock_in: string } | null;
			checkinMethod: 'pin' | 'qr';
			weekMinutes: number;
			weekDays: number;
		};
	};

	let data = $state<DashboardData | null>(null);
	let loading = $state(true);
	let busy = $state(false);
	let error = $state<string | null>(null);
	let scanning = $state(false);

	let firstName = $derived((auth.bootstrap?.profile?.full_name ?? 'there').split(' ')[0]);
	let hour = new Date().getHours();
	let greeting = hour < 12 ? 'Good morning' : hour < 18 ? 'Good afternoon' : 'Good evening';
	let dateLabel = new Date().toLocaleDateString(undefined, { weekday: 'long', day: 'numeric', month: 'long' });

	async function load() {
		loading = true;
		try {
			data = await api.get<DashboardData>('/api/mobile/dashboard');
		} finally {
			loading = false;
		}
	}

	$effect(() => {
		load();
	});

	function checklistTitle(c: ChecklistRun['checklists']) {
		const item = Array.isArray(c) ? c[0] : c;
		return item?.title ?? 'Checklist';
	}

	function fmtTime(iso: string) {
		return new Date(iso).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
	}

	async function runAction(action: string, body: Record<string, unknown> = {}) {
		error = null;
		busy = true;
		try {
			await api.post('/api/mobile/attendance', { action, ...body });
			await load();
		} catch (err) {
			error = err instanceof Error ? err.message : 'Something went wrong.';
		} finally {
			busy = false;
		}
	}

	async function onQrResult(payload: string) {
		scanning = false;
		busy = true;
		error = null;
		try {
			await api.post('/api/mobile/qr-checkin', { payload });
			await load();
		} catch (err) {
			error = err instanceof Error ? err.message : 'Something went wrong.';
		} finally {
			busy = false;
		}
	}
</script>

<div class="screen">
	<div class="header">
		<h1>{greeting}, {firstName}</h1>
		<p class="muted">{dateLabel}</p>
	</div>

	{#if loading}
		<p class="muted">Loading…</p>
	{:else if data}
		<section class="card clock-card">
			{#if data.attendance.checkinMethod === 'qr'}
				<div>
					<p class="title">{data.attendance.openRecord ? "You're clocked in" : 'Ready to start your shift?'}</p>
					<p class="muted">Scan the code at your branch to clock {data.attendance.openRecord ? 'out' : 'in'}.</p>
				</div>
				<button class="btn primary" disabled={busy} onclick={() => (scanning = true)}>
					{data.attendance.openRecord ? 'Scan to clock out' : 'Scan to clock in'}
				</button>
			{:else if data.attendance.openRecord}
				<div>
					<p class="title">You're clocked in</p>
					<p class="muted">Since {fmtTime(data.attendance.openRecord.clock_in)}</p>
				</div>
				<button class="btn danger" disabled={busy} onclick={() => runAction('clockOut', { id: data?.attendance.openRecord?.id })}>Clock out</button>
			{:else}
				<div>
					<p class="title">Ready to start your shift?</p>
					<p class="muted">Clock in to begin tracking your hours.</p>
				</div>
				<button class="btn primary" disabled={busy} onclick={() => runAction('clockIn')}>Clock in</button>
			{/if}
			{#if error}<p class="error">{error}</p>{/if}
		</section>

		<div class="tiles">
			<div class="tile">
				<span class="tile-value">{Math.floor(data.attendance.weekMinutes / 60)}h {data.attendance.weekMinutes % 60}m</span>
				<span class="tile-label">This week</span>
			</div>
			<div class="tile">
				<span class="tile-value">{data.attendance.weekDays}</span>
				<span class="tile-label">Days worked</span>
			</div>
		</div>

		<section>
			<div class="section-header">
				<h2>My Tasks</h2>
				<a href="/tasks">View all</a>
			</div>
			{#if data.tasks.length === 0}
				<p class="muted">You're all caught up - no open tasks.</p>
			{:else}
				<ul class="list">
					{#each data.tasks.slice(0, 4) as task (task.id)}
						<li class="row-card">
							<span>{task.title}</span>
							<span class="tag priority-{task.priority}">{task.priority}</span>
						</li>
					{/each}
				</ul>
			{/if}
		</section>

		<section>
			<div class="section-header">
				<h2>My Checklists</h2>
				<a href="/checklists">View all</a>
			</div>
			{#if data.checklists.overdue.length === 0 && data.checklists.dueToday.length === 0}
				<p class="muted">Nothing due today.</p>
			{:else}
				<ul class="list">
					{#each [...data.checklists.overdue, ...data.checklists.dueToday].slice(0, 4) as run (run.id)}
						<li>
							<a class="row-card" href={`/checklists/${run.id}`}>{checklistTitle(run.checklists)}</a>
						</li>
					{/each}
				</ul>
			{/if}
		</section>

		<section>
			<div class="section-header">
				<h2>Announcements</h2>
				<a href="/announcements">View all</a>
			</div>
			{#if data.announcements.length === 0}
				<p class="muted">No announcements yet.</p>
			{:else}
				<ul class="list">
					{#each data.announcements as a (a.id)}
						<li>
							<a class="row-card" href="/announcements">
								{#if a.urgent}🔴{:else if a.pinned}📌{/if}
								{a.title}
							</a>
						</li>
					{/each}
				</ul>
			{/if}
		</section>

		{#if data.courses.length > 0}
			<section>
				<div class="section-header">
					<h2>My Training</h2>
					<a href="/training">View all</a>
				</div>
				<ul class="list">
					{#each data.courses.slice(0, 3) as course (course.id)}
						<li>
							<a class="row-card" href={`/training/${course.id}`}>
								{course.title}
								<span class="muted small">{course.completedLessons}/{course.totalLessons}</span>
							</a>
						</li>
					{/each}
				</ul>
			</section>
		{/if}
	{/if}
</div>

{#if scanning}
	<QrScanner onResult={onQrResult} onClose={() => (scanning = false)} />
{/if}

<style>
	.screen {
		display: flex;
		flex-direction: column;
		gap: 20px;
	}

	.header h1 {
		font-size: 20px;
		margin: 0;
	}

	h2 {
		font-size: 14px;
		margin: 0;
		color: var(--text-2, #444);
	}

	.section-header {
		display: flex;
		align-items: center;
		justify-content: space-between;
		margin-bottom: 8px;
	}

	.section-header a {
		font-size: 12px;
		color: var(--primary-dark, #111);
		text-decoration: none;
	}

	.card {
		background: var(--surface, #fff);
		border: 1px solid var(--border, #eee);
		border-radius: var(--radius-sm, 10px);
		padding: 14px;
	}

	.clock-card {
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: 12px;
		flex-wrap: wrap;
	}

	.title {
		font-size: 14px;
		font-weight: 600;
		margin: 0;
	}

	.tiles {
		display: flex;
		gap: 12px;
	}

	.tile {
		flex: 1;
		background: var(--surface, #fff);
		border: 1px solid var(--border, #eee);
		border-radius: var(--radius-sm, 10px);
		padding: 14px;
		display: flex;
		flex-direction: column;
		gap: 4px;
	}

	.tile-value {
		font-size: 18px;
		font-weight: 700;
	}

	.tile-label {
		font-size: 12px;
		color: var(--muted-2, #888);
	}

	.list {
		list-style: none;
		margin: 0;
		padding: 0;
		display: flex;
		flex-direction: column;
		gap: 8px;
	}

	.row-card {
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: 8px;
		background: var(--surface, #fff);
		border: 1px solid var(--border, #eee);
		border-radius: var(--radius-sm, 10px);
		padding: 12px 14px;
		font-size: 13.5px;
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

	.error {
		color: var(--danger, #c0392b);
		font-size: 13px;
		margin: 6px 0 0;
	}

	.btn {
		padding: 10px 16px;
		border-radius: var(--radius-sm, 8px);
		border: none;
		font-size: 13px;
		font-weight: 600;
		white-space: nowrap;
	}

	.btn.primary {
		background: var(--primary, #111);
		color: #fff;
	}

	.btn.danger {
		background: var(--danger, #c0392b);
		color: #fff;
	}

	.btn:disabled {
		opacity: 0.6;
	}

	.tag {
		font-size: 11px;
		font-weight: 600;
		padding: 2px 8px;
		border-radius: 999px;
		background: var(--surface-2, #eee);
		color: var(--text-2, #444);
		flex: 0 0 auto;
	}

	.tag.priority-urgent,
	.tag.priority-high {
		background: var(--danger-soft, #fbdcd7);
		color: var(--danger, #c0392b);
	}
</style>
