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
	let now = $state(new Date());
	let hasLoadedOnce = false;

	let firstName = $derived((auth.bootstrap?.profile?.full_name ?? 'there').split(' ')[0]);
	let hour = new Date().getHours();
	let greeting = hour < 12 ? 'Good morning' : hour < 18 ? 'Good afternoon' : 'Good evening';
	let dateLabel = new Date().toLocaleDateString(undefined, { weekday: 'long', day: 'numeric', month: 'long' });

	async function load() {
		// Only the very first fetch should blank the page - refreshing after an
		// action (e.g. a QR scan) must never wipe tasks/checklists/announcements
		// the user is already looking at just to update the clock card.
		if (!hasLoadedOnce) loading = true;
		try {
			data = await api.get<DashboardData>('/api/mobile/dashboard');
		} finally {
			loading = false;
			hasLoadedOnce = true;
		}
	}

	$effect(() => {
		load();
	});

	// Only ticks while actually clocked in - no point burning battery on a
	// per-second timer the rest of the time.
	$effect(() => {
		if (!data?.attendance.openRecord) return;
		const t = setInterval(() => (now = new Date()), 1000);
		return () => clearInterval(t);
	});

	let elapsedLabel = $derived.by(() => {
		const openRecord = data?.attendance.openRecord;
		if (!openRecord) return null;
		const totalSeconds = Math.max(0, Math.floor((now.getTime() - new Date(openRecord.clock_in).getTime()) / 1000));
		const h = Math.floor(totalSeconds / 3600);
		const m = Math.floor((totalSeconds % 3600) / 60);
		const s = totalSeconds % 60;
		return `${h}h ${String(m).padStart(2, '0')}m ${String(s).padStart(2, '0')}s`;
	});

	function checklistTitle(c: ChecklistRun['checklists']) {
		const item = Array.isArray(c) ? c[0] : c;
		return item?.title ?? 'Checklist';
	}

	function fmtTime(iso: string) {
		return new Date(iso).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
	}

	async function onQrResult(payload: string) {
		// Close the camera immediately (the code's been read), but keep `busy`
		// true and visible on the dashboard until the round-trip finishes - the
		// gap between closing the scanner and the card actually updating was
		// otherwise silent, which reads as "did that even work?".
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

<div class="page-header">
	<div>
		<h1 class="page-title">{greeting}, {firstName}</h1>
		<p class="page-sub">{dateLabel}</p>
	</div>
</div>

{#if loading}
	<p class="empty-state">Loading…</p>
{:else if data}
	<div class="card clock-card" class:clock-active={!!data.attendance.openRecord}>
		<div class="card-body clock-card-body">
			{#if data.attendance.checkinMethod === 'qr'}
				{#key data.attendance.openRecord?.id ?? 'out'}
					<div class="clock-status">
						<p class="clock-title">
							{#if data.attendance.openRecord}<span class="live-dot"></span>{/if}
							{data.attendance.openRecord ? "You're clocked in" : 'Ready to start your shift?'}
						</p>
						{#if data.attendance.openRecord && !busy}
							<p class="clock-timer">{elapsedLabel}</p>
							<p class="page-sub" style="margin-top: 1px;">Since {fmtTime(data.attendance.openRecord.clock_in)}</p>
						{:else}
							<p class="page-sub" style="margin-top: 2px;">
								{busy ? 'Updating your status…' : `Scan the code at your branch to clock ${data.attendance.openRecord ? 'out' : 'in'}.`}
							</p>
						{/if}
					</div>
				{/key}
				<button class="btn {data.attendance.openRecord ? 'btn-danger' : 'btn-primary'}" disabled={busy} onclick={() => (scanning = true)}>
					{busy ? 'Updating…' : data.attendance.openRecord ? 'Scan to clock out' : 'Scan to clock in'}
				</button>
			{:else}
				<div>
					<p class="clock-title">Time clock not available here</p>
					<p class="page-sub" style="margin-top: 2px;">Your branch uses the time clock on-site - clock in and out there.</p>
				</div>
			{/if}
			{#if error}<p class="field-error" style="margin-top: 10px;">{error}</p>{/if}
		</div>
	</div>

	<div class="stat-row two-up">
		<div class="stat-tile">
			<div class="stat-top"><span class="stat-label">This Week</span></div>
			<span class="stat-number">{Math.floor(data.attendance.weekMinutes / 60)}h {data.attendance.weekMinutes % 60}m</span>
			<span class="stat-caption">hours worked</span>
		</div>
		<div class="stat-tile">
			<div class="stat-top"><span class="stat-label">Days Worked</span></div>
			<span class="stat-number">{data.attendance.weekDays}</span>
			<span class="stat-caption">this week</span>
		</div>
	</div>

	<div class="card" style="margin-top: 20px;">
		<div class="card-header">
			<span class="card-title">My Tasks</span>
			<a href="/tasks" class="btn btn-ghost" style="height: 26px; font-size: 12px;">View all</a>
		</div>
		<div class="card-body" style="padding: 0;">
			{#if data.tasks.length === 0}
				<p class="empty-state">You're all caught up - no open tasks.</p>
			{:else}
				{#each data.tasks.slice(0, 4) as task (task.id)}
					<div class="list-row">
						<p class="row-title">{task.title}</p>
						<span class="badge {task.priority === 'urgent' || task.priority === 'high' ? 'danger' : 'muted'}">{task.priority}</span>
					</div>
				{/each}
			{/if}
		</div>
	</div>

	<div class="card" style="margin-top: 14px;">
		<div class="card-header">
			<span class="card-title">My Checklists</span>
			<a href="/checklists" class="btn btn-ghost" style="height: 26px; font-size: 12px;">View all</a>
		</div>
		<div class="card-body" style="padding: 0;">
			{#if data.checklists.overdue.length === 0 && data.checklists.dueToday.length === 0}
				<p class="empty-state">Nothing due today.</p>
			{:else}
				{#each [...data.checklists.overdue, ...data.checklists.dueToday].slice(0, 4) as run (run.id)}
					<a class="list-row" style="text-decoration: none; color: inherit;" href={`/checklists/${run.id}`}>
						<p class="row-title">{checklistTitle(run.checklists)}</p>
					</a>
				{/each}
			{/if}
		</div>
	</div>

	<div class="card" style="margin-top: 14px;">
		<div class="card-header">
			<span class="card-title">Announcements</span>
			<a href="/announcements" class="btn btn-ghost" style="height: 26px; font-size: 12px;">View all</a>
		</div>
		<div class="card-body" style="padding: 0;">
			{#if data.announcements.length === 0}
				<p class="empty-state">No announcements yet.</p>
			{:else}
				{#each data.announcements as a (a.id)}
					<a class="list-row" style="text-decoration: none; color: inherit;" href="/announcements">
						<p class="row-title">{#if a.urgent}🔴 {:else if a.pinned}📌 {/if}{a.title}</p>
					</a>
				{/each}
			{/if}
		</div>
	</div>

	{#if data.courses.length > 0}
		<div class="card" style="margin-top: 14px;">
			<div class="card-header">
				<span class="card-title">My Training</span>
				<a href="/training" class="btn btn-ghost" style="height: 26px; font-size: 12px;">View all</a>
			</div>
			<div class="card-body" style="padding: 0;">
				{#each data.courses.slice(0, 3) as course (course.id)}
					<a class="list-row" style="text-decoration: none; color: inherit;" href={`/training/${course.id}`}>
						<p class="row-title">{course.title}</p>
						<span class="row-meta">{course.completedLessons}/{course.totalLessons}</span>
					</a>
				{/each}
			</div>
		</div>
	{/if}
{/if}

{#if scanning}
	<QrScanner
		onResult={onQrResult}
		onClose={() => (scanning = false)}
		deniedMessage="Couldn't access the camera. Enable camera access for SessionPilot OPS in your device Settings, then try again."
	/>
{/if}

<style>
	.clock-card {
		background: linear-gradient(120deg, var(--primary-soft) 0%, var(--surface) 55%);
		transition: background 500ms var(--ease);
	}
	.clock-card.clock-active {
		background: linear-gradient(120deg, #e5f7ec 0%, var(--surface) 55%);
	}
	.clock-card-body {
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: 14px;
		flex-wrap: wrap;
	}
	.clock-status {
		animation: slideUp var(--dur) var(--ease);
	}
	.clock-title {
		display: flex;
		align-items: center;
		font-size: 14px;
		font-weight: 600;
	}
	.clock-timer {
		font-size: 22px;
		font-weight: 800;
		letter-spacing: -0.02em;
		font-variant-numeric: tabular-nums;
		color: var(--success);
		margin-top: 3px;
	}
	.live-dot {
		display: inline-block;
		width: 8px;
		height: 8px;
		border-radius: 50%;
		background: var(--success);
		margin-right: 7px;
		flex: 0 0 auto;
		animation: livePulse 1.6s ease-in-out infinite;
	}
	@keyframes livePulse {
		0%,
		100% {
			box-shadow: 0 0 0 0 rgba(26, 158, 78, 0.45);
		}
		50% {
			box-shadow: 0 0 0 6px rgba(26, 158, 78, 0);
		}
	}
	.stat-row.two-up {
		grid-template-columns: repeat(2, 1fr);
		margin-top: 14px;
	}
</style>
