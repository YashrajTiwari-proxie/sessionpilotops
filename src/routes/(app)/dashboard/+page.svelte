<script lang="ts">
	import { enhance } from '$app/forms';
	import { invalidateAll } from '$app/navigation';
	import EmptyState from '$lib/components/EmptyState.svelte';
	import { formatTime } from '$lib/time';
	import { formatCurrency as formatCurrencyBase } from '$lib/currency';
	import QrScanner from '$lib/components/QrScanner.svelte';
	import type { ActionData, PageData } from './$types';

	let { data, form }: { data: PageData; form: ActionData } = $props();
	let timeFormat = $derived(data.restaurant?.time_format ?? '24h');
	function formatCurrency(value: number) {
		return formatCurrencyBase(value, data.restaurant?.currency ?? 'SEK');
	}

	let showScanner = $state(false);
	let qrResult = $state<{ punched: 'in' | 'out'; late?: boolean; workedMinutes?: number } | null>(null);
	let qrError = $state('');

	async function handleQrResult(payload: string) {
		showScanner = false;
		qrError = '';
		try {
			const res = await fetch('/api/qr-checkin', {
				method: 'POST',
				headers: { 'Content-Type': 'application/json' },
				body: JSON.stringify({ payload })
			});
			const body = await res.json();
			if (!res.ok) {
				qrError = body.message ?? 'Could not complete check-in.';
				return;
			}
			qrResult = body;
			await invalidateAll();
		} catch {
			qrError = 'Could not reach the server - check your connection and try again.';
		}
	}

	let summary = $state(data.lastSummary);
	let generating = $state(false);
	let summaryError = $state('');

	let pendingTasks = $derived(data.tasks.filter((t) => t.status === 'pending'));
	let overdueTasks = $derived(data.tasks.filter((t) => t.status === 'overdue'));

	let firstName = $derived((data.profile?.full_name ?? 'there').split(' ')[0]);
	let hour = new Date().getHours();
	let greeting = hour < 12 ? 'Good morning' : hour < 18 ? 'Good afternoon' : 'Good evening';
	let dateLabel = new Date().toLocaleDateString(undefined, { weekday: 'long', day: 'numeric', month: 'long' });

	let routinePct = $derived(
		data.checklistStats.total > 0 ? Math.round((data.checklistStats.completed / data.checklistStats.total) * 100) : 0
	);

	const RING_RADIUS = 30;
	const RING_CIRCUMFERENCE = 2 * Math.PI * RING_RADIUS;
	let ringOffset = $derived(RING_CIRCUMFERENCE * (1 - routinePct / 100));

	let maxAttendance = $derived(Math.max(1, ...data.attendanceTrend.map((d) => d.count)));
	let attendanceHasData = $derived(data.attendanceTrend.some((d) => d.count > 0));

	async function generateSummary() {
		generating = true;
		summaryError = '';
		try {
			const res = await fetch('/api/ai-summary', { method: 'POST' });
			if (!res.ok) {
				const body = await res.json().catch(() => ({ message: 'We could not generate a summary. Please try again.' }));
				throw new Error(body.message ?? 'We could not generate a summary. Please try again.');
			}
			summary = await res.json();
		} catch (e) {
			summaryError = e instanceof Error ? e.message : 'We could not generate a summary. Please try again.';
		} finally {
			generating = false;
		}
	}
</script>

<svelte:head>
	<title>Dashboard - SessionPilot OPS</title>
</svelte:head>

<div class="page-header">
	<div>
		<h1 class="page-title">{greeting}, {firstName}</h1>
		<p class="page-sub">{dateLabel}</p>
	</div>
</div>

{#if form?.error}
	<p class="field-error" style="margin-bottom: 14px;">{form.error}</p>
{/if}

{#if data.isManager}
	<!-- ===================== Manager / Owner view ===================== -->

	<div class="stat-row">
		{#if data.featureFlags.tasks}
			<div class="stat-tile">
				<div class="stat-top">
					<span class="stat-label">Open Tasks</span>
					<span class="stat-icon">
						<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="3" width="18" height="18" rx="2"/><path d="M8 12h8M12 8v8"/></svg>
					</span>
				</div>
				<span class="stat-number">{pendingTasks.length}</span>
				<span class="stat-caption">{overdueTasks.length > 0 ? `${overdueTasks.length} overdue` : 'Nothing overdue'}</span>
			</div>
		{/if}

		{#if data.featureFlags.attendance}
			<div class="stat-tile">
				<div class="stat-top">
					<span class="stat-label">On Shift Now</span>
					<span class="stat-icon">
						<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/></svg>
					</span>
				</div>
				<span class="stat-number">{data.presentCount}</span>
				<span class="stat-caption">employees clocked in</span>
			</div>
		{/if}

		{#if data.featureFlags.food_safety}
			<div class="stat-tile">
				<div class="stat-top">
					<span class="stat-label">Food Safety</span>
					<span class="stat-icon" class:alert={data.criticalTemps.length > 0}>
						<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 2v6M12 8a4 4 0 0 0-4 4v8h8v-8a4 4 0 0 0-4-4z"/></svg>
						</span>
				</div>
				<span class="stat-number" class:alert={data.criticalTemps.length > 0}>{data.criticalTemps.length}</span>
				<span class="stat-caption">critical readings today</span>
			</div>
		{/if}

		{#if data.featureFlags.inventory}
			<div class="stat-tile">
				<div class="stat-top">
					<span class="stat-label">Stock Alerts</span>
					<span class="stat-icon" class:alert={data.lowStock.length > 0}>
						<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 8l-9-5-9 5v8l9 5 9-5V8z"/></svg>
					</span>
				</div>
				<span class="stat-number" class:alert={data.lowStock.length > 0}>{data.lowStock.length}</span>
				<span class="stat-caption">items low or out of stock</span>
			</div>
		{/if}

		{#if data.featureFlags.schedule}
			<div class="stat-tile">
				<div class="stat-top">
					<span class="stat-label">Schedule Gaps</span>
					<span class="stat-icon" class:alert={data.scheduleGaps > 0}>
						<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 3"/></svg>
					</span>
				</div>
				<span class="stat-number" class:alert={data.scheduleGaps > 0}>{data.scheduleGaps}</span>
				<span class="stat-caption">shift slots understaffed today</span>
			</div>
		{/if}

		{#if data.featureFlags.payroll && data.payrollSnapshot}
			<div class="stat-tile">
				<div class="stat-top">
					<span class="stat-label">Payroll (MTD)</span>
					<span class="stat-icon">
						<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 1v22M17 5H9.5a3.5 3.5 0 0 0 0 7h5a3.5 3.5 0 0 1 0 7H6"/></svg>
					</span>
				</div>
				<span class="stat-number">{data.payrollSnapshot.totalHours}h</span>
				<span class="stat-caption">{formatCurrency(data.payrollSnapshot.totalPay)} so far this month</span>
			</div>
		{/if}
	</div>

	<div class="card-grid">
		{#if data.featureFlags.ai_briefing}
			<div class="card span-full">
				<div class="card-header">
					<span class="card-title">AI Daily Briefing</span>
					<button class="btn btn-primary" onclick={generateSummary} disabled={generating}>
						{generating ? 'Generating…' : summary ? 'Refresh briefing' : 'Generate briefing'}
					</button>
				</div>
				<div class="card-body" style="min-height: 90px;">
					{#if summaryError}
						<p class="field-error">{summaryError}</p>
					{:else if summary}
						<p style="font-size: 13.5px; color: var(--text-2); white-space: pre-wrap; line-height: 1.6;">{summary.content}</p>
						<p class="stat-label" style="margin-top: 12px;">Generated {new Date(summary.generated_at).toLocaleString()}</p>
					{:else}
						<EmptyState message="Get a 7-day operations recap - risks first, then wins. Select Generate briefing to start." />
					{/if}
				</div>
			</div>
		{/if}

		{#if data.featureFlags.checklists}
			<div class="card">
				<div class="card-header"><span class="card-title">Today's Routines</span></div>
				<div class="card-body">
					{#if data.checklistStats.total > 0}
						<div style="display: flex; align-items: center; gap: 16px;">
							<svg width="72" height="72" viewBox="0 0 72 72" style="flex-shrink: 0;">
								<circle cx="36" cy="36" r={RING_RADIUS} fill="none" stroke="var(--border-2)" stroke-width="8" />
								<circle
									cx="36"
									cy="36"
									r={RING_RADIUS}
									fill="none"
									stroke="var(--primary)"
									stroke-width="8"
									stroke-linecap="round"
									stroke-dasharray={RING_CIRCUMFERENCE}
									stroke-dashoffset={ringOffset}
									transform="rotate(-90 36 36)"
								/>
								<text x="36" y="40" text-anchor="middle" font-size="16" font-weight="600" fill="var(--text)">{routinePct}%</text>
							</svg>
							<p class="stat-caption" style="font-size: 12px; color: var(--muted);">
								{data.checklistStats.completed} of {data.checklistStats.total} routine runs done today
							</p>
						</div>
					{:else}
						<EmptyState message="No routine runs scheduled for today. Generate runs from a routine's page." />
					{/if}
				</div>
			</div>
		{/if}

		{#if data.featureFlags.attendance}
			<div class="card" style="min-height: 160px;">
				<div class="card-header"><span class="card-title">Weekly Attendance</span></div>
				<div class="card-body">
					{#if attendanceHasData}
						<div class="bar-chart">
							{#each data.attendanceTrend as d (d.date)}
								<div class="bar-chart-col">
									<span class="bar-chart-value">{d.count || ''}</span>
									<div class="bar-chart-bar" style="height: {(d.count / maxAttendance) * 100}%;" title="{d.count} clocked in on {d.label}"></div>
									<span class="bar-chart-label">{d.label}</span>
								</div>
							{/each}
						</div>
					{:else}
						<EmptyState message="No attendance recorded in the last 7 days." />
					{/if}
				</div>
			</div>
		{/if}

		{#if data.featureFlags.incidents}
			<div class="card" style="min-height: 160px;">
				<div class="card-header">
					<span class="card-title">Incidents</span>
					<a href="/incidents" class="btn btn-ghost" style="height: 26px; font-size: 12px;">View all</a>
				</div>
				<div class="card-body">
					{#if data.openIncidents > 0}
						<div style="display: flex; align-items: baseline; gap: 6px; margin-bottom: 6px;">
							<span class="hero-number" style="color: var(--danger);">{data.openIncidents}</span>
							<span style="font-size: 12px; color: var(--muted);">open</span>
						</div>
						<p class="stat-caption" style="font-size: 12px; color: var(--muted);">Incidents waiting for review or resolution.</p>
					{:else}
						<EmptyState message="No open incidents. All clear." />
					{/if}
				</div>
			</div>
		{/if}

		{#if data.featureFlags.announcements}
			<div class="card" style="min-height: 160px;">
				<div class="card-header">
					<span class="card-title">Announcements</span>
					<a href="/announcements" class="btn btn-ghost" style="height: 26px; font-size: 12px;">View all</a>
				</div>
				<div class="card-body" style="padding: 0;">
					{#if data.announcements.length}
						{#each data.announcements as item (item.id)}
							<a href="/announcements" class="list-row" style="text-decoration: none; color: inherit;">
								<div style="min-width: 0;">
									<p class="row-title">{#if item.pinned}📌 {/if}{item.title}</p>
									<p class="row-meta">{new Date(item.created_at).toLocaleDateString()}</p>
								</div>
							</a>
						{/each}
					{:else}
						<EmptyState message="No announcements yet." />
					{/if}
				</div>
			</div>
		{/if}

		{#if data.featureFlags.food_safety}
			<div class="card" style="min-height: 160px;">
				<div class="card-header">
					<span class="card-title">Food Safety Alerts</span>
					<a href="/food-safety" class="btn btn-ghost" style="height: 26px; font-size: 12px;">View all</a>
				</div>
				<div class="card-body">
					{#if data.criticalTemps.length}
						<ul style="list-style: none; padding: 0; margin: 0; display: flex; flex-direction: column; gap: 8px;">
							{#each data.criticalTemps.slice(0, 5) as t}
								<li><span class="badge danger">{t.area.replace('_', ' ')}: {t.value_c}°C</span></li>
							{/each}
						</ul>
					{:else}
						<EmptyState message="All temperature readings are within safe limits today." />
					{/if}
				</div>
			</div>
		{/if}

		{#if data.featureFlags.inventory}
			<div class="card" style="min-height: 160px;">
				<div class="card-header">
					<span class="card-title">Inventory Alerts</span>
					<a href="/inventory" class="btn btn-ghost" style="height: 26px; font-size: 12px;">View all</a>
				</div>
				<div class="card-body">
					{#if data.lowStock.length}
						<ul style="list-style: none; padding: 0; margin: 0; display: flex; flex-direction: column; gap: 8px;">
							{#each data.lowStock.slice(0, 5) as item}
								<li style="display: flex; justify-content: space-between; align-items: center; font-size: 12.5px; gap: 8px;">
									<span>{item.name}</span>
									<span class="badge {item.current_stock === 0 ? 'danger' : 'muted'}">
										{item.current_stock === 0 ? 'Out of stock' : `Low · ${item.current_stock} ${item.unit}`}
									</span>
								</li>
							{/each}
						</ul>
					{:else}
						<EmptyState message="Inventory levels look healthy." />
					{/if}
				</div>
			</div>

			<div class="card" style="min-height: 160px;">
				<div class="card-header">
					<span class="card-title">Item Requests</span>
					<a href="/inventory/requests" class="btn btn-ghost" style="height: 26px; font-size: 12px;">View all</a>
				</div>
				<div class="card-body">
					{#if data.pendingItemRequests > 0}
						<div style="display: flex; align-items: baseline; gap: 6px; margin-bottom: 6px;">
							<span class="hero-number">{data.pendingItemRequests}</span>
							<span style="font-size: 12px; color: var(--muted);">pending</span>
						</div>
						<p class="stat-caption" style="font-size: 12px; color: var(--muted);">Missing or wasted items requested by the team.</p>
					{:else}
						<EmptyState message="No open item requests." />
					{/if}
				</div>
			</div>

			<div class="card" style="min-height: 160px;">
				<div class="card-header"><span class="card-title">Waste (7 days)</span></div>
				<div class="card-body">
					{#if data.wasteSnapshot.count > 0}
						<div style="display: flex; align-items: baseline; gap: 6px; margin-bottom: 6px;">
							<span class="hero-number">{data.wasteSnapshot.count}</span>
							<span style="font-size: 12px; color: var(--muted);">logged entries</span>
						</div>
						<p class="stat-caption" style="font-size: 12px; color: var(--muted);">{formatCurrency(data.wasteSnapshot.cost)} in waste cost this week.</p>
					{:else}
						<EmptyState message="No waste logged in the last 7 days." />
					{/if}
				</div>
			</div>
		{/if}

		{#if data.featureFlags.schedule}
			<div class="card" style="min-height: 160px;">
				<div class="card-header">
					<span class="card-title">Shift Requests</span>
					<a href="/schedule" class="btn btn-ghost" style="height: 26px; font-size: 12px;">Open schedule</a>
				</div>
				<div class="card-body">
					{#if data.pendingShiftRequests > 0 || data.pendingLeaveRequests > 0}
						<div style="display: flex; flex-direction: column; gap: 8px;">
							<div style="display: flex; justify-content: space-between; font-size: 12.5px;">
								<span>Open shift requests</span>
								<span class="badge {data.pendingShiftRequests > 0 ? 'danger' : 'muted'}">{data.pendingShiftRequests}</span>
							</div>
							<div style="display: flex; justify-content: space-between; font-size: 12.5px;">
								<span>Pending leave requests</span>
								<span class="badge {data.pendingLeaveRequests > 0 ? 'danger' : 'muted'}">{data.pendingLeaveRequests}</span>
							</div>
						</div>
					{:else}
						<EmptyState message="No shift or leave requests waiting on you." />
					{/if}
				</div>
			</div>
		{/if}

		{#if data.featureFlags.attendance}
			<div class="card span-full" style="min-height: 120px;">
				<div class="card-header">
					<span class="card-title">On Shift Now</span>
					<a href="/attendance" class="btn btn-ghost" style="height: 26px; font-size: 12px;">Timesheet</a>
				</div>
				<div class="card-body">
					{#if data.presentEmployees.length}
						<div style="display: flex; flex-wrap: wrap; gap: 8px;">
							{#each data.presentEmployees as a}
								<span class="badge">{a.fullName}</span>
							{/each}
						</div>
					{:else}
						<EmptyState message="No one is clocked in right now." />
					{/if}
				</div>
			</div>
		{/if}
	</div>
{:else}
	<!-- ===================== Employee "My Day" view ===================== -->

	{#if qrError}<p class="field-error" style="margin-bottom: 14px;">{qrError}</p>{/if}
	{#if qrResult}
		<p class="field-hint" style="margin-bottom: 14px; color: var(--success);">
			{qrResult.punched === 'in' ? `Clocked in${qrResult.late ? ' (late)' : ''}.` : `Clocked out - worked ${qrResult.workedMinutes ?? 0}m.`}
		</p>
	{/if}

	<div class="card-grid">
		{#if data.featureFlags.attendance}
			<div class="card span-full clock-card">
				<div class="card-body" style="display: flex; justify-content: space-between; align-items: center; gap: 14px; flex-wrap: wrap;">
					<div>
						{#if data.openAttendance}
							<p style="font-size: 14px; font-weight: 600;">You're clocked in</p>
							{#if data.checkinMethod === 'qr'}
								<p style="font-size: 12px; color: var(--muted); margin-top: 2px;">Scan the code at your branch to clock out.</p>
							{:else}
								<p style="font-size: 12px; color: var(--muted); margin-top: 2px;">
									Since {formatTime(data.openAttendance.clock_in, timeFormat)}
								</p>
							{/if}
						{:else}
							<p style="font-size: 14px; font-weight: 600;">Ready to start your shift?</p>
							<p style="font-size: 12px; color: var(--muted); margin-top: 2px;">
								{data.checkinMethod === 'qr' ? 'Scan the code at your branch to clock in.' : 'Clock in to begin tracking your hours.'}
							</p>
						{/if}
					</div>
					{#if data.checkinMethod === 'qr'}
						<button class="btn btn-primary" type="button" onclick={() => (showScanner = true)}>
							{data.openAttendance ? 'Scan to clock out' : 'Scan to clock in'}
						</button>
					{:else if data.openAttendance}
						<form method="POST" action="?/clockOut" use:enhance>
							<input type="hidden" name="id" value={data.openAttendance.id} />
							<button class="btn btn-danger" type="submit">Clock out</button>
						</form>
					{:else}
						<form method="POST" action="?/clockIn" use:enhance>
							<button class="btn btn-primary" type="submit">Clock in</button>
						</form>
					{/if}
				</div>
			</div>
		{/if}

		{#if data.featureFlags.tasks}
			<div class="card" style="min-height: 180px;">
				<div class="card-header">
					<span class="card-title">My Tasks</span>
					<a href="/tasks" class="btn btn-ghost" style="height: 26px; font-size: 12px;">View all</a>
				</div>
				<div class="card-body" style="padding: 0;">
					{#if data.tasks.length}
						{#each data.tasks.slice(0, 5) as task}
							<div class="list-row">
								<div>
									<p class="row-title">{task.title}</p>
									{#if task.deadline}
										<p class="row-meta">Due {new Date(task.deadline).toLocaleString([], { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' })}</p>
									{/if}
								</div>
								<span class="badge {task.status === 'overdue' ? 'danger' : 'muted'}">{task.priority}</span>
							</div>
						{/each}
					{:else}
						<EmptyState message="You're all caught up - no open tasks." />
					{/if}
				</div>
			</div>
		{/if}

		{#if data.featureFlags.checklists}
			<div class="card" style="min-height: 180px;">
				<div class="card-header">
					<span class="card-title">My Checklists</span>
					<a href="/checklists" class="btn btn-ghost" style="height: 26px; font-size: 12px;">View all</a>
				</div>
				<div class="card-body" style="padding: 0;">
					{#if data.myRuns.length}
						{#each data.myRuns.slice(0, 5) as run}
							<a href={`/checklists/runs/${run.id}`} class="list-row" style="text-decoration: none; color: inherit;">
								<div>
									<p class="row-title">{run.checklists?.title}</p>
									{#if run.due_at}
										<p class="row-meta">Due {new Date(run.due_at).toLocaleString([], { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' })}</p>
									{/if}
								</div>
								<span class="badge {run.status === 'overdue' ? 'danger' : 'muted'}">{run.status}</span>
							</a>
						{/each}
					{:else}
						<EmptyState message="No checklists assigned to you right now." />
					{/if}
				</div>
			</div>
		{/if}

		{#if data.featureFlags.announcements}
			<div class="card" style="min-height: 180px;">
				<div class="card-header">
					<span class="card-title">Announcements</span>
					<a href="/announcements" class="btn btn-ghost" style="height: 26px; font-size: 12px;">View all</a>
				</div>
				<div class="card-body" style="padding: 0;">
					{#if data.announcements.length}
						{#each data.announcements as item (item.id)}
							<a href="/announcements" class="list-row" style="text-decoration: none; color: inherit;">
								<div style="min-width: 0;">
									<p class="row-title">{#if item.pinned}📌 {/if}{item.title}</p>
									<p class="row-meta">{new Date(item.created_at).toLocaleDateString()}</p>
								</div>
							</a>
						{/each}
					{:else}
						<EmptyState message="No announcements yet." />
					{/if}
				</div>
			</div>
		{/if}

		{#if data.featureFlags.training}
			<div class="card" style="min-height: 180px;">
				<div class="card-header">
					<span class="card-title">My Training</span>
					<a href="/training" class="btn btn-ghost" style="height: 26px; font-size: 12px;">View all</a>
				</div>
				<div class="card-body">
					{#if data.myCourses.length}
						<div style="display: flex; flex-direction: column; gap: 12px;">
							{#each data.myCourses.slice(0, 4) as course}
								<a href={`/training/${course.id}`} style="text-decoration: none; color: inherit;">
									<p style="font-size: 13px; font-weight: 500; margin-bottom: 5px;">{course.title}</p>
									<div class="progress" style="margin-bottom: 3px;">
										<span style="width: {course.totalLessons > 0 ? (course.completedLessons / course.totalLessons) * 100 : 0}%;"></span>
									</div>
									<p class="row-meta">{course.completedLessons}/{course.totalLessons} lessons</p>
								</a>
							{/each}
						</div>
					{:else}
						<EmptyState message="No courses assigned to your job role yet." />
					{/if}
				</div>
			</div>
		{/if}

		{#if data.featureFlags.inventory}
			<div class="card" style="min-height: 180px;">
				<div class="card-header">
					<span class="card-title">Item Requests</span>
					<a href="/inventory/requests" class="btn btn-ghost" style="height: 26px; font-size: 12px;">Request an item</a>
				</div>
				<div class="card-body">
					<EmptyState message="Missing an ingredient or need to report waste? Submit a request for your manager." />
				</div>
			</div>
		{/if}
	</div>
{/if}

{#if showScanner}
	<QrScanner onResult={handleQrResult} onClose={() => (showScanner = false)} />
{/if}

<style>
	.clock-card {
		background: linear-gradient(120deg, var(--primary-soft) 0%, var(--surface) 55%);
	}

	.bar-chart {
		display: flex;
		align-items: flex-end;
		gap: 8px;
		height: 110px;
	}

	.bar-chart-col {
		flex: 1;
		display: flex;
		flex-direction: column;
		align-items: center;
		justify-content: flex-end;
		gap: 4px;
		height: 100%;
		min-width: 0;
	}

	.bar-chart-value {
		font-size: 11px;
		font-weight: 600;
		color: var(--text-2);
		min-height: 14px;
	}

	.bar-chart-bar {
		width: 100%;
		max-width: 22px;
		background: var(--primary);
		border-radius: 4px 4px 0 0;
		min-height: 2px;
	}

	.bar-chart-label {
		font-size: 11px;
		color: var(--muted);
	}
</style>
