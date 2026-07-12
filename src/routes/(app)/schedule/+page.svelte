<script lang="ts">
	import { enhance } from '$app/forms';
	import EmptyState from '$lib/components/EmptyState.svelte';
	import Modal from '$lib/components/Modal.svelte';
	import { formatTime } from '$lib/time';
	import type { ActionData, PageData } from './$types';

	let { data, form }: { data: PageData; form: ActionData } = $props();
	let showShiftForm = $state(false);
	let showLeaveForm = $state(false);
	let timeFormat = $derived(data.restaurant?.time_format ?? '24h');

	const MONTH_NAMES = [
		'January', 'February', 'March', 'April', 'May', 'June',
		'July', 'August', 'September', 'October', 'November', 'December'
	];
	const WEEKDAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

	let prevMonth = $derived(data.month === 1 ? { year: data.year - 1, month: 12 } : { year: data.year, month: data.month - 1 });
	let nextMonth = $derived(data.month === 12 ? { year: data.year + 1, month: 1 } : { year: data.year, month: data.month + 1 });
	let todayStr = $derived(new Date().toISOString().slice(0, 10));

	function linkFor(year: number, month: number, branch: string) {
		return `/schedule?branch=${branch}&year=${year}&month=${month}`;
	}

	function dayHref(date: string) {
		return `/schedule/${date}?branch=${data.selectedBranchId}`;
	}

	function isClosedWeekday(date: string) {
		const jsDay = new Date(`${date}T00:00:00`).getDay();
		return data.closedWeekdays.includes(jsDay);
	}
</script>

<svelte:head>
	<title>Schedule - SessionPilot OPS</title>
</svelte:head>

<div class="page-header">
	<div>
		<h1 class="page-title">Shift Plan</h1>
		<p class="page-sub">Plan the roles you need each day and fill them with the right people.</p>
	</div>
</div>

{#if form?.error}
	<p class="field-error" style="margin-bottom: 14px;">{form.error}</p>
{/if}

<div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 8px; flex-wrap: wrap; gap: 8px;">
	<div style="display: flex; align-items: center; gap: 8px;">
		<select class="field-select" onchange={(e) => (window.location.href = linkFor(data.year, data.month, (e.target as HTMLSelectElement).value))}>
			{#each data.branches as b}
				<option value={b.id} selected={b.id === data.selectedBranchId}>{b.name}</option>
			{/each}
		</select>
	</div>
	<div style="display: flex; align-items: center; gap: 8px;">
		<a class="btn btn-ghost icon-btn" href={linkFor(prevMonth.year, prevMonth.month, data.selectedBranchId)} title="Previous month">
			<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M15 18l-6-6 6-6" /></svg>
		</a>
		<span style="font-size: 13px; font-weight: 500; min-width: 130px; text-align: center;">{MONTH_NAMES[data.month - 1]} {data.year}</span>
		<a class="btn btn-ghost icon-btn" href={linkFor(nextMonth.year, nextMonth.month, data.selectedBranchId)} title="Next month">
			<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M9 18l6-6-6-6" /></svg>
		</a>
	</div>
</div>

<div class="calendar-legend">
	<span class="legend-item"><span class="dot filled"></span> Role filled</span>
	<span class="legend-item"><span class="dot unfilled"></span> Role still needed</span>
</div>

<div class="calendar" style="margin-bottom: 20px;">
	{#each WEEKDAYS as wd}
		<div class="calendar-weekday">{wd}</div>
	{/each}
	{#each data.grid as day (day.date)}
		{@const stat = data.dayStats[day.date]}
		{@const holidays = data.holidaysByDate[day.date] ?? []}
		{@const closed = isClosedWeekday(day.date) || holidays.some((h) => h.type === 'closed')}
		<a
			href={dayHref(day.date)}
			class="calendar-day"
			class:out-of-month={!day.inMonth}
			class:today={day.date === todayStr}
			class:closed-day={closed}
			title={holidays.map((h) => h.name).join(', ')}
		>
			<span class="calendar-day-number">{Number(day.date.slice(8, 10))}</span>
			{#if holidays.length > 0}
				<span class="holiday-badge" class:closed-badge={closed}>{holidays[0].name}</span>
			{:else if closed}
				<span class="holiday-badge closed-badge">Closed</span>
			{/if}
			{#if stat && stat.needed > 0}
				{@const filled = Math.min(stat.filled, stat.needed)}
				{@const shown = Math.min(stat.needed, 8)}
				<span class="shift-dots" title={`${stat.filled} of ${stat.needed} roles filled`}>
					{#each Array(shown) as _, i (i)}
						<span class="dot" class:filled={i < filled}></span>
					{/each}
					{#if stat.needed > 8}<span class="dot-more">+{stat.needed - 8}</span>{/if}
				</span>
			{/if}
		</a>
	{/each}
</div>

<div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 8px;">
	<p class="section-label">Shifts</p>
	{#if data.canManage}
		<button class="btn btn-ghost" onclick={() => (showShiftForm = !showShiftForm)}>{showShiftForm ? 'Cancel' : '+ New shift'}</button>
	{/if}
</div>

<Modal open={showShiftForm} title="New Shift" onClose={() => (showShiftForm = false)}>
	<form
		method="POST"
		action="?/createShift"
		use:enhance={() => {
			return async ({ update }) => {
				await update();
				showShiftForm = false;
			};
		}}
	>
		<div style="display: flex; gap: 10px;">
			<div class="field" style="flex: 1;">
				<label class="field-label" for="profileId">Employee</label>
				<select class="field-select" id="profileId" name="profileId" required>
					<option value="">Select employee</option>
					{#each data.employees as e}
						<option value={e.id}>{e.full_name}</option>
					{/each}
				</select>
			</div>
			<div class="field" style="flex: 1;">
				<label class="field-label" for="position">Position</label>
				<input class="field-input" id="position" name="position" placeholder="e.g. Line cook" required />
			</div>
			<div class="field" style="flex: 1;">
				<label class="field-label" for="station">Station</label>
				<input class="field-input" id="station" name="station" placeholder="Kitchen, Dining..." />
			</div>
		</div>
		<div style="display: flex; gap: 10px;">
			<div class="field" style="flex: 1;">
				<label class="field-label" for="startTime">Start</label>
				<input class="field-input" type="datetime-local" id="startTime" name="startTime" required />
			</div>
			<div class="field" style="flex: 1;">
				<label class="field-label" for="endTime">End</label>
				<input class="field-input" type="datetime-local" id="endTime" name="endTime" required />
			</div>
		</div>
		<button class="btn btn-primary" style="margin-top: 10px;" type="submit">Create shift</button>
	</form>
</Modal>

{#if data.shifts.length === 0}
	<div class="card" style="min-height: 90px; position: relative; margin-bottom: 20px;">
		<EmptyState message="No shifts scheduled yet." />
	</div>
{:else}
	<div style="display: flex; flex-direction: column; gap: 6px; margin-bottom: 20px;">
		{#each data.shifts as shift (shift.id)}
			<div class="card">
				<div class="card-body" style="display: flex; justify-content: space-between; align-items: center; flex-wrap: wrap; gap: 8px;">
					<div>
						<p style="font-size: 13px; font-weight: 500;">
							<a href={`/employees/${shift.profile_id}`} style="text-decoration: none; color: inherit;">{shift.profiles?.full_name}</a> · {shift.position}
						</p>
						<p style="font-size: 11px; color: var(--muted);">
							{new Date(shift.start_time).toLocaleDateString()} {formatTime(shift.start_time, timeFormat)} → {formatTime(shift.end_time, timeFormat)}
							{#if shift.station} · {shift.station}{/if}
						</p>
					</div>
					{#if data.canManage}
						<form method="POST" action="?/deleteShift" use:enhance>
							<input type="hidden" name="id" value={shift.id} />
							<button class="btn btn-ghost icon-btn" title="Delete" type="submit">
								<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
									<path d="M3 6h18M8 6V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2m3 0v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6h14z" />
								</svg>
							</button>
						</form>
					{/if}
				</div>
			</div>
		{/each}
	</div>
{/if}

<div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 8px;">
	<p class="section-label">{data.canManage ? 'Leave Requests' : 'My Leave Requests'}</p>
	<button class="btn btn-ghost" onclick={() => (showLeaveForm = !showLeaveForm)}>{showLeaveForm ? 'Cancel' : '+ Request leave'}</button>
</div>

<Modal open={showLeaveForm} title="Request Leave" onClose={() => (showLeaveForm = false)}>
	<form
		method="POST"
		action="?/requestLeave"
		use:enhance={() => {
			return async ({ update }) => {
				await update();
				showLeaveForm = false;
			};
		}}
	>
		<div class="field">
			<label class="field-label" for="type">Type</label>
			<input class="field-input" id="type" name="type" placeholder="e.g. Vacation, Sick" required />
		</div>
		<div style="display: flex; gap: 10px;">
			<div class="field" style="flex: 1;">
				<label class="field-label" for="startDate">Start date</label>
				<input class="field-input" type="date" id="startDate" name="startDate" required />
			</div>
			<div class="field" style="flex: 1;">
				<label class="field-label" for="endDate">End date</label>
				<input class="field-input" type="date" id="endDate" name="endDate" required />
			</div>
		</div>
		<button class="btn btn-primary" style="margin-top: 10px;" type="submit">Submit request</button>
	</form>
</Modal>

{#if data.leaveRequests.length === 0}
	<div class="card" style="min-height: 90px; position: relative;">
		<EmptyState message="No leave requests." />
	</div>
{:else}
	<div style="display: flex; flex-direction: column; gap: 6px;">
		{#each data.leaveRequests as leave (leave.id)}
			<div class="card">
				<div class="card-body" style="display: flex; justify-content: space-between; align-items: center; flex-wrap: wrap; gap: 8px;">
					<div>
						<p style="font-size: 13px; font-weight: 500;">
							<a href={`/employees/${leave.profile_id}`} style="text-decoration: none; color: inherit;">{leave.profiles?.full_name}</a> · {leave.type}
						</p>
						<p style="font-size: 11px; color: var(--muted);">{leave.start_date} → {leave.end_date}</p>
					</div>
					<div style="display: flex; align-items: center; gap: 8px;">
						<span class="badge {leave.status === 'approved' ? 'success' : leave.status === 'rejected' ? 'danger' : 'muted'}">{leave.status}</span>
						{#if data.canManage && leave.status === 'pending'}
							<form method="POST" action="?/updateLeaveStatus" use:enhance>
								<input type="hidden" name="id" value={leave.id} />
								<input type="hidden" name="status" value="approved" />
								<button class="btn btn-ghost" type="submit">Approve</button>
							</form>
							<form method="POST" action="?/updateLeaveStatus" use:enhance>
								<input type="hidden" name="id" value={leave.id} />
								<input type="hidden" name="status" value="rejected" />
								<button class="btn btn-ghost" type="submit">Reject</button>
							</form>
						{/if}
					</div>
				</div>
			</div>
		{/each}
	</div>
{/if}

<style>
	.calendar {
		display: grid;
		grid-template-columns: repeat(7, 1fr);
		gap: 1px;
		background: var(--border);
		border-radius: var(--radius);
		overflow: hidden;
	}

	.calendar-weekday {
		background: var(--surface-2);
		padding: 6px 0;
		text-align: center;
		font-size: 10px;
		font-weight: 600;
		color: var(--muted-2);
		text-transform: uppercase;
	}

	.calendar-day {
		background: var(--surface);
		min-height: 64px;
		padding: 6px;
		display: flex;
		flex-direction: column;
		gap: 4px;
		text-decoration: none;
		color: var(--text);
		transition: background var(--dur) var(--ease);
	}

	.calendar-day:hover {
		background: var(--surface-2);
	}

	.calendar-day.out-of-month {
		color: var(--muted-2);
		background: var(--surface-2);
	}

	.calendar-day.closed-day {
		background: #fbe9e9;
	}

	.holiday-badge {
		font-size: 8.5px;
		font-weight: 600;
		color: var(--primary-dark);
		background: var(--primary-soft);
		border-radius: 4px;
		padding: 1px 4px;
		white-space: nowrap;
		overflow: hidden;
		text-overflow: ellipsis;
		max-width: 100%;
	}

	.holiday-badge.closed-badge {
		color: var(--danger);
		background: #fbe9e9;
	}

	.calendar-day.today .calendar-day-number {
		color: #fff;
		font-weight: 700;
		background: var(--danger);
		border-radius: 50%;
	}

	.calendar-day-number {
		font-size: 12px;
		width: 20px;
		height: 20px;
		display: inline-flex;
		align-items: center;
		justify-content: center;
	}

	@media (max-width: 720px) {
		.calendar-day {
			min-height: 44px;
			padding: 4px;
		}
	}
</style>
