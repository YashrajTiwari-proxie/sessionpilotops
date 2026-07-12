<script lang="ts">
	import { onMount } from 'svelte';
	import { goto, invalidateAll } from '$app/navigation';
	import { enhance } from '$app/forms';
	import { formatTime } from '$lib/time';
	import QrScanner from '$lib/components/QrScanner.svelte';
	import type { ActionData, PageData } from './$types';

	let { data, form }: { data: PageData; form: ActionData } = $props();

	let expanded = $state(false);
	let timeFormat = $derived(data.restaurant?.time_format ?? '24h');
	let gridScrollEl = $state<HTMLDivElement | null>(null);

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

	const ROW_HEIGHT = 48;
	const WEEKDAY_LABELS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
	const MONTH_NAMES = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];

	function toDate(dateStr: string) {
		return new Date(`${dateStr}T00:00:00`);
	}

	function addDays(dateStr: string, n: number) {
		const d = toDate(dateStr);
		d.setDate(d.getDate() + n);
		return d.toISOString().slice(0, 10);
	}

	function monthOf(dateStr: string) {
		return dateStr.slice(0, 7);
	}

	function hourFraction(iso: string) {
		const d = new Date(iso);
		return d.getHours() + d.getMinutes() / 60;
	}

	function hourFractionFromTimeStr(t: string) {
		const [h, m] = t.split(':').map(Number);
		return h + m / 60;
	}

	let weekDays = $derived.by(() => {
		const idx = data.grid.findIndex((d) => d.date === data.selectedDate);
		const weekStartIdx = idx >= 0 ? Math.floor(idx / 7) * 7 : 0;
		return data.grid.slice(weekStartIdx, weekStartIdx + 7);
	});

	function goToDate(dateStr: string) {
		goto(`/my-shifts?date=${dateStr}&month=${monthOf(dateStr)}`, { keepFocus: true, noScroll: true });
	}

	function prevWeek() {
		goToDate(addDays(data.selectedDate, -7));
	}

	function nextWeek() {
		goToDate(addDays(data.selectedDate, 7));
	}

	function prevMonth() {
		const d = new Date(data.year, data.month - 2, 1);
		goToDate(`${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-01`);
	}

	function nextMonth() {
		const d = new Date(data.year, data.month, 1);
		goToDate(`${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-01`);
	}

	function overlaps(a: { start: number; end: number }, b: { start: number; end: number }) {
		return a.start < b.end && a.end > b.start;
	}

	// Every distinct role requirement in the window is a real, separately
	// requestable shift - a cook slot and a server slot at the same hour both
	// show, side by side. The only thing that removes an alternative from view
	// is being assigned to something else that overlaps it - once I'm working
	// 10-18 as a cook, there's no point still showing me the 10-18 server slot.
	let myShiftIntervals = $derived(data.myShiftsToday.map((s) => ({ start: hourFraction(s.start_time), end: hourFraction(s.end_time) || 24 })));

	let openSlotsToday = $derived(
		data.requirements
			.filter((req) => !req.amAssigned && (req.filled < req.count_needed || req.myRequest))
			.map((req) => ({ req, start: hourFractionFromTimeStr(req.start_time), end: hourFractionFromTimeStr(req.end_time) || 24 }))
			.filter((ev) => !myShiftIntervals.some((iv) => overlaps(iv, ev)))
			.map((ev) => ev.req)
	);

	type LaneEvent = { key: string; start: number; end: number };

	// Blocks that genuinely overlap in time (two different roles both needed
	// at once) get split into side-by-side lanes instead of stacking.
	function layoutEvents<T extends LaneEvent>(events: T[]): (T & { lane: number; totalLanes: number })[] {
		const sorted = [...events].sort((a, b) => a.start - b.start || a.end - b.end);
		const clusters: T[][] = [];
		let current: T[] = [];
		let currentEnd = -Infinity;
		for (const ev of sorted) {
			if (current.length > 0 && ev.start >= currentEnd) {
				clusters.push(current);
				current = [];
				currentEnd = -Infinity;
			}
			current.push(ev);
			currentEnd = Math.max(currentEnd, ev.end);
		}
		if (current.length > 0) clusters.push(current);

		return clusters.flatMap((cluster) => {
			const laneEnds: number[] = [];
			const withLane = cluster.map((ev) => {
				let lane = laneEnds.findIndex((end) => end <= ev.start);
				if (lane === -1) {
					lane = laneEnds.length;
					laneEnds.push(ev.end);
				} else {
					laneEnds[lane] = ev.end;
				}
				return { ...ev, lane };
			});
			return withLane.map((ev) => ({ ...ev, totalLanes: laneEnds.length }));
		});
	}

	let dayTimeline = $derived.by(() => {
		const shiftEvents = data.myShiftsToday.map((shift) => ({
			kind: 'shift' as const,
			key: `shift-${shift.id}`,
			start: hourFraction(shift.start_time),
			end: hourFraction(shift.end_time) || 24,
			shift,
			req: null as (typeof openSlotsToday)[number] | null
		}));

		const slotEvents = openSlotsToday.map((req) => ({
			kind: (req.myRequest?.status === 'pending' ? 'pending' : req.myRequest?.status === 'rejected' ? 'declined' : 'open') as
				| 'pending'
				| 'declined'
				| 'open',
			key: `slot-${req.id}`,
			start: hourFractionFromTimeStr(req.start_time),
			end: hourFractionFromTimeStr(req.end_time) || 24,
			shift: null as (typeof data.myShiftsToday)[number] | null,
			req
		}));

		return layoutEvents([...shiftEvents, ...slotEvents]);
	});

	let dateLabel = $derived(toDate(data.selectedDate).toLocaleDateString(undefined, { weekday: 'long', month: 'long', day: 'numeric' }));

	// Hours outside the branch's open window (or the whole day, if closed) render as
	// zebra stripes so it's obvious at a glance when the employee isn't expected to work.
	let closedRanges = $derived.by(() => {
		if (data.isClosed) return [{ start: 0, end: 24 }];
		if (!data.openTime || !data.closeTime) return [];
		const openHour = hourFractionFromTimeStr(data.openTime);
		const closeHour = hourFractionFromTimeStr(data.closeTime);
		const ranges: { start: number; end: number }[] = [];
		if (openHour > 0) ranges.push({ start: 0, end: openHour });
		if (closeHour < 24) ranges.push({ start: closeHour, end: 24 });
		return ranges;
	});

	onMount(() => {
		const startHours = [
			...data.myShiftsToday.map((s) => hourFraction(s.start_time)),
			...openSlotsToday.map((r) => hourFractionFromTimeStr(r.start_time))
		];
		const anchorHour = startHours.length > 0 ? Math.max(0, Math.min(...startHours) - 1) : 8;
		if (gridScrollEl) gridScrollEl.scrollTop = anchorHour * ROW_HEIGHT;
	});
</script>

<svelte:head>
	<title>Shifts - SessionPilot OPS</title>
</svelte:head>

{#if form?.error}<p class="field-error" style="margin-bottom: 12px;">{form.error}</p>{/if}
{#if qrError}<p class="field-error" style="margin-bottom: 12px;">{qrError}</p>{/if}
{#if qrResult}
	<p class="field-hint qr-result-banner" style="margin-bottom: 12px;">
		{qrResult.punched === 'in' ? `Clocked in${qrResult.late ? ' (late)' : ''}.` : `Clocked out - worked ${qrResult.workedMinutes ?? 0}m.`}
	</p>
{/if}

<div class="shifts-page">
{#if data.openRecord || data.canClockIn}
	<div class="card clock-card">
		<div class="card-body clock-card-body">
			{#if data.checkinMethod === 'qr'}
				<div>
					<p class="clock-status">{data.openRecord ? "You're clocked in" : 'Ready to start your shift?'}</p>
					<p class="field-hint">
						{data.branchName} uses QR check-in - scan the code displayed there to {data.openRecord ? 'clock out' : 'clock in'}.
					</p>
				</div>
				<button class="btn btn-primary" type="button" onclick={() => (showScanner = true)}>
					{data.openRecord ? 'Scan to clock out' : 'Scan to clock in'}
				</button>
			{:else if data.openRecord}
				<div>
					<p class="clock-status">You're clocked in</p>
					<p class="field-hint">Since {formatTime(data.openRecord.clock_in, timeFormat)}</p>
				</div>
				<form method="POST" action="?/clockOut" use:enhance>
					<input type="hidden" name="id" value={data.openRecord.id} />
					<button class="btn btn-danger" type="submit">Clock out</button>
				</form>
			{:else}
				<div>
					<p class="clock-status">Ready to start your shift?</p>
					<p class="field-hint">Clock in when you arrive.</p>
				</div>
				<form method="POST" action="?/clockIn" use:enhance>
					<button class="btn btn-primary" type="submit">Clock in</button>
				</form>
			{/if}
		</div>
	</div>
{/if}

{#if !data.branchName}
	<div class="card" style="min-height: 100px; position: relative;">
		<p class="field-hint" style="padding: 20px; text-align: center;">You're not assigned to a branch yet - ask your manager.</p>
	</div>
{:else}
	<div class="card calendar-card">
		<div class="calendar-header">
			{#if expanded}
				<button class="btn btn-ghost icon-btn" type="button" onclick={prevMonth} aria-label="Previous month">‹</button>
				<span class="calendar-title">{MONTH_NAMES[data.month - 1]} {data.year}</span>
				<button class="btn btn-ghost icon-btn" type="button" onclick={nextMonth} aria-label="Next month">›</button>
			{:else}
				<button class="btn btn-ghost icon-btn" type="button" onclick={prevWeek} aria-label="Previous week">‹</button>
				<span class="calendar-title">{MONTH_NAMES[data.month - 1]} {data.year}</span>
				<button class="btn btn-ghost icon-btn" type="button" onclick={nextWeek} aria-label="Next week">›</button>
			{/if}
			<button class="btn btn-ghost expand-btn" type="button" onclick={() => goToDate(new Date().toISOString().slice(0, 10))}>
				Today
			</button>
			<button class="btn btn-ghost expand-btn" type="button" onclick={() => (expanded = !expanded)}>
				{expanded ? 'Show week' : 'Show month'}
			</button>
		</div>

		{#if !expanded}
			<div class="week-strip">
				{#each weekDays as day, i (day.date)}
					<button
						class="day-pill"
						class:selected={day.date === data.selectedDate}
						class:today={day.date === new Date().toISOString().slice(0, 10)}
						type="button"
						onclick={() => goToDate(day.date)}
					>
						<span class="day-pill-weekday">{WEEKDAY_LABELS[i]}</span>
						<span class="day-pill-num">{Number(day.date.slice(8, 10))}</span>
						{#if data.daysWithMyShifts.includes(day.date)}<span class="day-dot"></span>{/if}
					</button>
				{/each}
			</div>
		{:else}
			<div class="month-grid">
				{#each WEEKDAY_LABELS as w}
					<span class="month-grid-weekday">{w}</span>
				{/each}
				{#each data.grid as day (day.date)}
					<button
						class="month-cell"
						class:selected={day.date === data.selectedDate}
						class:out-of-month={!day.inMonth}
						class:today={day.date === new Date().toISOString().slice(0, 10)}
						type="button"
						onclick={() => goToDate(day.date)}
					>
						{Number(day.date.slice(8, 10))}
						{#if data.daysWithMyShifts.includes(day.date)}<span class="day-dot"></span>{/if}
					</button>
				{/each}
			</div>
		{/if}
	</div>

	<p class="section-label" style="margin: 16px 0 8px;">{dateLabel}</p>

	{#if data.holidayLabel}
		<div class="hours-banner warn">
			<strong>{data.holidayLabel}</strong>
			{#if data.isClosed} — branch closed all day.{:else if data.openTime && data.closeTime} — open {data.openTime.slice(0, 5)}–{data.closeTime.slice(0, 5)}.{/if}
		</div>
	{:else if data.isClosed}
		<div class="hours-banner warn"><strong>Branch closed today</strong> — per weekly operating hours.</div>
	{/if}

	<div class="time-grid-scroll" bind:this={gridScrollEl}>
	<div class="time-grid" style={`grid-auto-rows: ${ROW_HEIGHT}px;`}>
		{#each Array(24) as _, h}
			<span class="hour-label" style={`grid-row: ${h + 1}; grid-column: 1;`}>{formatTime(`2000-01-01T${String(h).padStart(2, '0')}:00:00`, timeFormat)}</span>
		{/each}
		<div class="day-column" style={`grid-column: 2; grid-row: 1 / span 24; height: ${24 * ROW_HEIGHT}px;`}>
			{#each closedRanges as range}
				<div class="zebra-block" style={`top: ${range.start * ROW_HEIGHT}px; height: ${(range.end - range.start) * ROW_HEIGHT}px;`}></div>
			{/each}
			{#each dayTimeline as ev (ev.key)}
				{@const leftPct = (ev.lane / ev.totalLanes) * 100}
				{@const widthPct = 100 / ev.totalLanes}
				{@const posStyle = `top: ${ev.start * ROW_HEIGHT}px; height: ${Math.max(20, (ev.end - ev.start) * ROW_HEIGHT - 2)}px; left: calc(${leftPct}% + 1px); width: calc(${widthPct}% - 2px);`}
				{#if ev.kind === 'shift'}
					<div class="grid-block filled" style={posStyle}>
						{ev.shift.position}{#if ev.shift.station} · {ev.shift.station}{/if}
					</div>
				{:else}
					{@const req = ev.req}
					{#if ev.kind === 'pending'}
						<form method="POST" action="?/withdrawRequest" use:enhance class="grid-block-form" style={posStyle}>
							<input type="hidden" name="id" value={req.myRequest.id} />
							<button class="grid-block open pending" type="submit" title="Requested - tap to withdraw">
								✓ {req.job_roles?.name} - requested
							</button>
						</form>
					{:else if ev.kind === 'declined'}
						<div class="grid-block open declined" style={posStyle}>
							{req.job_roles?.name} - declined
						</div>
					{:else}
						<form method="POST" action="?/requestShift" use:enhance class="grid-block-form" style={posStyle}>
							<input type="hidden" name="requirementId" value={req.id} />
							<button class="grid-block open" type="submit" title="Tap to request this shift">
								+ {req.job_roles?.name}
							</button>
						</form>
					{/if}
				{/if}
			{/each}
		</div>
	</div>
	</div>
{/if}
</div>

{#if showScanner}
	<QrScanner onResult={handleQrResult} onClose={() => (showScanner = false)} />
{/if}

<style>
	.shifts-page {
		display: flex;
		flex-direction: column;
	}

	.clock-card {
		margin-bottom: 16px;
	}

	.qr-result-banner {
		color: var(--success);
	}

	.clock-card-body {
		display: flex;
		justify-content: space-between;
		align-items: center;
		gap: 10px;
	}

	.clock-status {
		font-size: 14px;
		font-weight: 600;
	}

	.calendar-card {
		padding: 14px;
		margin-bottom: 16px;
	}

	.calendar-header {
		display: flex;
		align-items: center;
		gap: 8px;
		margin-bottom: 12px;
	}

	.calendar-title {
		font-size: 13px;
		font-weight: 600;
		flex: 1;
		text-align: center;
	}

	.expand-btn {
		font-size: 12px;
	}

	.week-strip {
		display: grid;
		grid-template-columns: repeat(7, 1fr);
		gap: 6px;
	}

	.day-pill {
		display: flex;
		flex-direction: column;
		align-items: center;
		gap: 3px;
		padding: 8px 2px;
		border: 1px solid var(--border-2);
		border-radius: var(--radius-sm);
		background: var(--surface);
		cursor: pointer;
		position: relative;
		transition: background var(--dur) var(--ease), border-color var(--dur) var(--ease);
	}

	.day-pill:hover {
		background: var(--surface-2);
	}

	.day-pill.today {
		border-color: var(--muted-2);
	}

	.day-pill.selected {
		background: var(--primary-soft);
		border-color: var(--primary-ring);
	}

	.day-pill-weekday {
		font-size: 10px;
		color: var(--muted);
		text-transform: uppercase;
	}

	.day-pill-num {
		font-size: 14px;
		font-weight: 600;
	}

	.day-dot {
		width: 5px;
		height: 5px;
		border-radius: 50%;
		background: var(--primary-dark);
	}

	.month-grid {
		display: grid;
		grid-template-columns: repeat(7, 1fr);
		gap: 4px;
	}

	.month-grid-weekday {
		font-size: 10px;
		color: var(--muted);
		text-transform: uppercase;
		text-align: center;
		padding-bottom: 4px;
	}

	.month-cell {
		display: flex;
		flex-direction: column;
		align-items: center;
		justify-content: center;
		gap: 2px;
		height: 40px;
		border: 1px solid transparent;
		border-radius: var(--radius-sm);
		background: none;
		font-size: 12.5px;
		cursor: pointer;
		color: var(--text);
		transition: background var(--dur) var(--ease);
	}

	.month-cell:hover {
		background: var(--surface-2);
	}

	.month-cell.out-of-month {
		color: var(--muted-2);
	}

	.month-cell.today {
		border-color: var(--muted-2);
	}

	.month-cell.selected {
		background: var(--primary-soft);
		border-color: var(--primary-ring);
		font-weight: 700;
	}

	.time-grid-scroll {
		max-height: 50dvh;
		overflow-y: auto;
		/* Deliberately no border/shadow/background here - it should scroll
		   without reading as a separate boxed panel on the page. */
	}

	/* On phones, the grid should fill whatever vertical space is actually left
	   after the clock card/calendar/banners above it - not a fixed fraction of
	   the screen, which leaves it too short on tall phones and cramped on
	   short ones. 32px = the app shell's top+bottom content padding on mobile
	   that isn't already covered by --header-h/--bottom-nav-h. */
	@media (max-width: 768px) {
		.shifts-page {
			height: calc(100dvh - var(--header-h) - var(--bottom-nav-h) - 32px);
		}

		.time-grid-scroll {
			flex: 1;
			min-height: 0;
			max-height: none;
		}
	}

	.time-grid {
		display: grid;
		grid-template-columns: 46px 1fr;
		position: relative;
	}

	.hour-label {
		font-size: 9.5px;
		color: var(--text-2);
		text-align: right;
		padding: 2px 4px 0 0;
		border-top: 1px solid var(--border-2);
		border-right: 1px solid var(--border-2);
	}

	.day-column {
		position: relative;
		border-left: 1px solid var(--border-2);
		background-image: repeating-linear-gradient(to bottom, var(--border) 0, var(--border) 1px, transparent 1px, transparent var(--row-h, 48px));
	}

	.grid-block,
	.grid-block-form {
		position: absolute;
	}

	.grid-block {
		border-radius: 6px;
		font-size: 12px;
		font-weight: 600;
		padding: 4px 8px;
		overflow: hidden;
		text-overflow: ellipsis;
		white-space: nowrap;
		line-height: 1.3;
	}

	.grid-block.filled {
		background: #e5f7ec;
		color: var(--success);
		border: 1px solid rgba(26, 158, 78, 0.3);
	}

	.grid-block-form button.grid-block {
		width: 100%;
		height: 100%;
		text-align: left;
		cursor: pointer;
		font-family: inherit;
	}

	.grid-block.open {
		background: transparent;
		border: 1px dashed var(--muted-2);
		color: var(--text);
	}

	.grid-block.open.pending {
		background: #fef3c7;
		border: 1px solid #f5c518;
		color: #92720a;
	}

	.grid-block.open.declined {
		background: #fbe9e9;
		border: 1px solid rgba(217, 54, 54, 0.25);
		color: var(--danger);
		cursor: default;
	}

	.zebra-block {
		position: absolute;
		left: 0;
		right: 0;
		background-image: repeating-linear-gradient(45deg, var(--border) 0, var(--border) 6px, transparent 6px, transparent 14px);
		pointer-events: none;
	}

	.hours-banner {
		font-size: 12.5px;
		color: var(--muted);
		background: var(--surface-2);
		border: 1px solid var(--border-2);
		border-radius: var(--radius-sm);
		padding: 8px 12px;
		margin-bottom: 12px;
	}

	.hours-banner.warn {
		color: var(--danger);
		background: #fbe9e9;
		border-color: rgba(217, 54, 54, 0.25);
	}
</style>
