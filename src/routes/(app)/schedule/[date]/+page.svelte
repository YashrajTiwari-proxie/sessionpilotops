<script lang="ts">
	import { tick } from 'svelte';
	import { enhance } from '$app/forms';
	import EmptyState from '$lib/components/EmptyState.svelte';
	import Modal from '$lib/components/Modal.svelte';
	import { formatTime } from '$lib/time';
	import type { ActionData, PageData } from './$types';

	let { data, form }: { data: PageData; form: ActionData } = $props();
	let showRequirementForm = $state(false);
	let showCopyForm = $state(false);
	let repeatMode = $state<'single' | 'multiple'>('single');
	let timeFormat = $derived(data.restaurant?.time_format ?? '24h');

	const ROW_HEIGHT = 48;
	const SNAP_MIN = 15;

	function hourFractionFromTimeStr(t: string) {
		const [h, m] = t.split(':').map(Number);
		return h + m / 60;
	}

	function minutesToTimeStr(mins: number) {
		return `${String(Math.floor(mins / 60)).padStart(2, '0')}:${String(mins % 60).padStart(2, '0')}`;
	}

	function snapMinutes(px: number) {
		const rawMin = (px / ROW_HEIGHT) * 60;
		return Math.max(0, Math.min(24 * 60, Math.round(rawMin / SNAP_MIN) * SNAP_MIN));
	}

	let dayColumnEl = $state<HTMLDivElement | null>(null);

	// Hours outside the branch's open window (or the whole day, if closed) render
	// as zebra stripes, same convention as the employee-facing shift grid.
	let closedRanges = $derived.by(() => {
		const closed = data.holidayToday?.type === 'closed' || data.hoursToday?.is_closed;
		if (closed) return [{ start: 0, end: 24 }];
		const openTime = data.holidayToday?.type === 'custom_hours' ? data.holidayToday.custom_open_time : data.hoursToday?.open_time;
		const closeTime = data.holidayToday?.type === 'custom_hours' ? data.holidayToday.custom_close_time : data.hoursToday?.close_time;
		if (!openTime || !closeTime) return [];
		const openHour = hourFractionFromTimeStr(openTime);
		const closeHour = hourFractionFromTimeStr(closeTime);
		const ranges: { start: number; end: number }[] = [];
		if (openHour > 0) ranges.push({ start: 0, end: openHour });
		if (closeHour < 24) ranges.push({ start: closeHour, end: 24 });
		return ranges;
	});

	type LaneEvent = { key: string; start: number; end: number };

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

	// While a block's edge is being dragged, show the live preview position
	// instead of its saved start/end - only applies to the one being resized.
	let resizePreview = $state<{ id: string; startMin: number; endMin: number } | null>(null);

	let gridEvents = $derived.by(() => {
		const events = data.requirements.map((req) => {
			if (resizePreview && resizePreview.id === req.id) {
				return { key: req.id, start: resizePreview.startMin / 60, end: resizePreview.endMin / 60, req };
			}
			return { key: req.id, start: hourFractionFromTimeStr(req.start_time), end: hourFractionFromTimeStr(req.end_time) || 24, req };
		});
		return layoutEvents(events);
	});

	// Drag-to-create a new requirement directly on the grid.
	let draftRange = $state<{ startMin: number; endMin: number } | null>(null);
	let showDraftForm = $state(false);
	let draftJobRoleId = $state('');
	let draftCount = $state(1);
	let draftStation = $state('');

	function onGridPointerDown(e: PointerEvent) {
		if (!data.canManage || !dayColumnEl) return;
		if ((e.target as HTMLElement).closest('.req-block, .resize-handle')) return;

		const rect = dayColumnEl.getBoundingClientRect();
		const anchorMin = snapMinutes(e.clientY - rect.top);
		draftRange = { startMin: anchorMin, endMin: anchorMin + SNAP_MIN };
		showDraftForm = false;

		function onMove(ev: PointerEvent) {
			const curMin = snapMinutes(ev.clientY - rect.top);
			draftRange = curMin >= anchorMin ? { startMin: anchorMin, endMin: Math.max(curMin, anchorMin + SNAP_MIN) } : { startMin: curMin, endMin: anchorMin };
		}
		function onUp() {
			window.removeEventListener('pointermove', onMove);
			window.removeEventListener('pointerup', onUp);
			if (draftRange && draftRange.endMin - draftRange.startMin >= SNAP_MIN) {
				showDraftForm = true;
			} else {
				draftRange = null;
			}
		}
		window.addEventListener('pointermove', onMove);
		window.addEventListener('pointerup', onUp);
	}

	function cancelDraft() {
		draftRange = null;
		showDraftForm = false;
		draftJobRoleId = '';
		draftCount = 1;
		draftStation = '';
	}

	// Drag an existing unfilled block's top/bottom edge to extend or shorten it.
	let resizeFormEl = $state<HTMLFormElement | null>(null);
	let resizeReqId = $state('');
	let resizeStartTime = $state('');
	let resizeEndTime = $state('');

	function onResizeHandlePointerDown(e: PointerEvent, req: { id: string; start_time: string; end_time: string }, edge: 'top' | 'bottom') {
		e.stopPropagation();
		e.preventDefault();
		if (!dayColumnEl) return;
		const rect = dayColumnEl.getBoundingClientRect();
		let startMin = Math.round(hourFractionFromTimeStr(req.start_time) * 60);
		let endMin = Math.round(hourFractionFromTimeStr(req.end_time) * 60);
		resizePreview = { id: req.id, startMin, endMin };

		function onMove(ev: PointerEvent) {
			const curMin = snapMinutes(ev.clientY - rect.top);
			if (edge === 'top') startMin = Math.min(curMin, endMin - SNAP_MIN);
			else endMin = Math.max(curMin, startMin + SNAP_MIN);
			resizePreview = { id: req.id, startMin, endMin };
		}
		async function onUp() {
			window.removeEventListener('pointermove', onMove);
			window.removeEventListener('pointerup', onUp);
			resizePreview = null;
			resizeReqId = req.id;
			resizeStartTime = minutesToTimeStr(startMin);
			resizeEndTime = minutesToTimeStr(endMin);
			await tick();
			resizeFormEl?.requestSubmit();
		}
		window.addEventListener('pointermove', onMove);
		window.addEventListener('pointerup', onUp);
	}

	function inNDaysStr(n: number) {
		const d = new Date(`${data.date}T00:00:00`);
		d.setDate(d.getDate() + n);
		return d.toISOString().slice(0, 10);
	}

	let prevDayStr = $derived(inNDaysStr(-1));
	let nextDayStr = $derived(inNDaysStr(1));
	const todayStr = new Date().toISOString().slice(0, 10);

	function goToDay(dateStr: string) {
		window.location.href = `/schedule/${dateStr}?branch=${data.branchId}`;
	}

	let dateLabel = $derived(
		new Date(`${data.date}T00:00:00`).toLocaleDateString(undefined, { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' })
	);

	function dotArray(filled: number, needed: number) {
		const capped = Math.min(needed, 8);
		return Array.from({ length: capped }, (_, i) => i < Math.min(filled, needed));
	}
</script>

<svelte:head>
	<title>{data.date} - Shift Plan - SessionPilot OPS</title>
</svelte:head>

<a href={`/schedule?branch=${data.branchId}`} class="back-link">&larr; Full calendar</a>

<div class="date-nav">
	<button class="btn btn-ghost icon-btn" type="button" onclick={() => goToDay(prevDayStr)} aria-label="Previous day">
		<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M15 18l-6-6 6-6" /></svg>
	</button>
	<input
		class="field-input date-input"
		type="date"
		value={data.date}
		onchange={(e) => goToDay((e.target as HTMLInputElement).value)}
	/>
	<button class="btn btn-ghost icon-btn" type="button" onclick={() => goToDay(nextDayStr)} aria-label="Next day">
		<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M9 18l6-6-6-6" /></svg>
	</button>
	{#if data.date !== todayStr}
		<button class="btn btn-ghost" type="button" onclick={() => goToDay(todayStr)}>Today</button>
	{/if}
</div>

<div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 4px; flex-wrap: wrap; gap: 8px;">
	<h1 class="page-title">{dateLabel}</h1>
	{#if data.canManage}
		<div style="display: flex; gap: 8px; flex-wrap: wrap;">
			<button class="btn btn-ghost" onclick={() => (showCopyForm = true)}>Copy schedule…</button>
			<form method="POST" action="?/autoAssign" use:enhance>
				<input type="hidden" name="branchId" value={data.branchId} />
				<button class="btn btn-primary" type="submit">Auto-assign missing roles</button>
			</form>
		</div>
	{/if}
</div>
<p style="font-size: 12px; color: var(--muted); margin-bottom: 4px;">{data.branch?.name}</p>

{#if data.holidayToday}
	<div class="hours-banner warn">
		<strong>{data.holidayToday.name}</strong>
		{#if data.holidayToday.type === 'closed'}
			— branch closed all day.
		{:else if data.holidayToday.type === 'half_day'}
			— half day.
		{:else if data.holidayToday.type === 'custom_hours' && data.holidayToday.custom_open_time}
			— open {data.holidayToday.custom_open_time.slice(0, 5)}–{data.holidayToday.custom_close_time?.slice(0, 5)}.
		{/if}
	</div>
{:else if data.hoursToday?.is_closed}
	<div class="hours-banner warn"><strong>Branch closed today</strong> — per weekly operating hours.</div>
{:else if data.hoursToday}
	<div class="hours-banner">Open {data.hoursToday.open_time?.slice(0, 5)}–{data.hoursToday.close_time?.slice(0, 5)} today.</div>
{/if}

{#if form?.error}
	<p class="field-error" style="margin-bottom: 14px;">{form.error}</p>
{/if}
{#if form?.autoAssignResult}
	<div class="badge {form.autoAssignResult.stillMissing > 0 ? 'muted' : 'success'}" style="display: inline-flex; margin-bottom: 14px;">
		Assigned {form.autoAssignResult.assigned}{form.autoAssignResult.stillMissing > 0 ? `, ${form.autoAssignResult.stillMissing} still unfilled (no matching employee available)` : ' - all roles filled'}
	</div>
{/if}
{#if form?.copyResult}
	<div class="badge success" style="display: inline-flex; margin-bottom: 14px;">
		Copied to {form.copyResult.occurrences} day{form.copyResult.occurrences === 1 ? '' : 's'}: {form.copyResult.requirements} requirement{form.copyResult.requirements === 1 ? '' : 's'}, {form.copyResult.shifts} shift{form.copyResult.shifts === 1 ? '' : 's'}
		{#if form.copyResult.skipped > 0}(skipped {form.copyResult.skipped} already there){/if}
	</div>
{/if}

<Modal open={showCopyForm} title="Copy Schedule" onClose={() => (showCopyForm = false)}>
	<form
		method="POST"
		action="?/copySchedule"
		use:enhance={() => {
			return async ({ update }) => {
				await update();
				showCopyForm = false;
			};
		}}
	>
		<input type="hidden" name="branchId" value={data.branchId} />
		<p class="field-hint" style="margin-bottom: 12px;">
			Copies today's role requirements and assigned shifts onto another day. Skips anything already there.
		</p>
		<div class="field">
			<label class="field-label" for="targetDate">Copy to</label>
			<input class="field-input" type="date" id="targetDate" name="targetDate" value={inNDaysStr(7)} required />
		</div>

		<div class="field" style="flex-direction: row; gap: 14px; align-items: center;">
			<label style="display: flex; align-items: center; gap: 5px; font-size: 12.5px; cursor: pointer;">
				<input type="radio" name="mode" value="single" bind:group={repeatMode} />
				Just that day
			</label>
			<label style="display: flex; align-items: center; gap: 5px; font-size: 12.5px; cursor: pointer;">
				<input type="radio" name="mode" value="multiple" bind:group={repeatMode} />
				Repeat it
			</label>
		</div>

		{#if repeatMode === 'multiple'}
			<div style="display: flex; gap: 10px;">
				<div class="field" style="flex: 1;">
					<label class="field-label" for="repeatCount">Number of times</label>
					<input class="field-input" type="number" min="2" max="52" id="repeatCount" name="repeatCount" value="4" />
				</div>
				<div class="field" style="flex: 1;">
					<label class="field-label" for="intervalDays">Every (days)</label>
					<input class="field-input" type="number" min="1" max="90" id="intervalDays" name="intervalDays" value="7" />
					<span class="field-hint">7 = weekly, 1 = every day</span>
				</div>
			</div>
		{:else}
			<input type="hidden" name="repeatCount" value="1" />
		{/if}

		<button class="btn btn-primary" style="margin-top: 12px;" type="submit">Copy schedule</button>
	</form>
</Modal>

<div class="stat-row" style="margin-bottom: 16px;">
	<div class="stat-tile">
		<span class="stat-label">Roles Needed</span>
		<span class="stat-number">{data.totalNeeded}</span>
		<span class="stat-caption">across {data.requirements.length} requirement{data.requirements.length === 1 ? '' : 's'}</span>
	</div>
	<div class="stat-tile">
		<span class="stat-label">Roles Filled</span>
		<span class="stat-number" class:alert={data.totalFilled < data.totalNeeded}>{data.totalFilled}</span>
		<span class="stat-caption">{data.totalNeeded - data.totalFilled > 0 ? `${data.totalNeeded - data.totalFilled} still open` : 'fully staffed'}</span>
	</div>
	<div class="stat-tile">
		<span class="stat-label">Hours Covered</span>
		<span class="stat-number">{data.hourCoverage.length - data.gapHours}/{data.hourCoverage.length}</span>
		<span class="stat-caption" class:alert={data.gapHours > 0}>{data.gapHours > 0 ? `${data.gapHours}h with nobody scheduled` : 'fully covered'}</span>
	</div>
</div>

{#if data.hourCoverage.length > 0}
	<div class="card" style="margin-bottom: 20px;">
		<div class="card-header"><span class="card-title">Hour-by-Hour Coverage</span></div>
		<div class="card-body">
			<div class="coverage-strip">
				{#each data.hourCoverage as block (block.hour)}
					<div class="coverage-block" class:covered={block.covered} title={`${block.label} · ${block.staffCount} on shift`}>
						<span class="coverage-hour">{block.hour}</span>
					</div>
				{/each}
			</div>
			<div class="calendar-legend" style="margin: 10px 0 0;">
				<span class="legend-item"><span class="dot filled"></span> Staffed</span>
				<span class="legend-item"><span class="dot unfilled"></span> Nobody scheduled</span>
			</div>
		</div>
	</div>
{/if}

<div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 8px;">
	<p class="section-label">Shift Blocks</p>
	{#if data.canManage}
		<span class="field-hint">Drag on the grid to add a role - drag an empty block's edge to resize it</span>
	{/if}
</div>

<form
	method="POST"
	action="?/resizeRequirement"
	bind:this={resizeFormEl}
	use:enhance={() => {
		return async ({ update }) => {
			await update();
		};
	}}
	style="display: none;"
>
	<input type="hidden" name="id" value={resizeReqId} />
	<input type="hidden" name="startTime" value={resizeStartTime} />
	<input type="hidden" name="endTime" value={resizeEndTime} />
</form>

<div class="card" style="margin-bottom: 20px;">
	<div class="card-body" style="padding: 12px;">
		<div class="shift-grid-scroll">
			<div class="shift-grid" style={`grid-auto-rows: ${ROW_HEIGHT}px;`}>
				{#each Array(24) as _, h}
					<span class="hour-label" style={`grid-row: ${h + 1}; grid-column: 1;`}>{formatTime(`2000-01-01T${String(h).padStart(2, '0')}:00:00`, timeFormat)}</span>
				{/each}
				<div
					class="day-column"
					bind:this={dayColumnEl}
					onpointerdown={onGridPointerDown}
					style={`grid-column: 2; grid-row: 1 / span 24; height: ${24 * ROW_HEIGHT}px;`}
				>
					{#each closedRanges as range}
						<div class="zebra-block" style={`top: ${range.start * ROW_HEIGHT}px; height: ${(range.end - range.start) * ROW_HEIGHT}px;`}></div>
					{/each}

					{#each gridEvents as ev (ev.key)}
						{@const leftPct = (ev.lane / ev.totalLanes) * 100}
						{@const widthPct = 100 / ev.totalLanes}
						{@const posStyle = `top: ${ev.start * ROW_HEIGHT}px; height: ${Math.max(20, (ev.end - ev.start) * ROW_HEIGHT - 2)}px; left: calc(${leftPct}% + 1px); width: calc(${widthPct}% - 2px);`}
						<div
							class="req-block"
							class:full={ev.req.filled >= ev.req.count_needed}
							class:partial={ev.req.filled > 0 && ev.req.filled < ev.req.count_needed}
							style={posStyle}
						>
							<span class="req-block-label">{ev.req.job_roles?.name}{#if ev.req.station} · {ev.req.station}{/if}</span>
							<span class="req-block-fill">{ev.req.filled}/{ev.req.count_needed}</span>
							{#if data.canManage && ev.req.filled === 0}
								<div class="resize-handle top" onpointerdown={(e) => onResizeHandlePointerDown(e, ev.req, 'top')}></div>
								<div class="resize-handle bottom" onpointerdown={(e) => onResizeHandlePointerDown(e, ev.req, 'bottom')}></div>
							{/if}
						</div>
					{/each}

					{#if draftRange}
						<div
							class="req-block draft"
							style={`top: ${(draftRange.startMin / 60) * ROW_HEIGHT}px; height: ${Math.max(20, ((draftRange.endMin - draftRange.startMin) / 60) * ROW_HEIGHT - 2)}px;`}
						>
							<span class="req-block-label">{minutesToTimeStr(draftRange.startMin)}–{minutesToTimeStr(draftRange.endMin)}</span>
						</div>
					{/if}
				</div>
			</div>
		</div>

		{#if showDraftForm && draftRange}
			<form
				method="POST"
				action="?/addRequirement"
				use:enhance={() => {
					return async ({ update, result }) => {
						await update();
						if (result.type === 'success') cancelDraft();
					};
				}}
				class="draft-form"
			>
				<input type="hidden" name="branchId" value={data.branchId} />
				<input type="hidden" name="startTime" value={minutesToTimeStr(draftRange.startMin)} />
				<input type="hidden" name="endTime" value={minutesToTimeStr(draftRange.endMin)} />
				<p class="field-hint" style="margin-bottom: 8px;">
					New requirement, {minutesToTimeStr(draftRange.startMin)}–{minutesToTimeStr(draftRange.endMin)}
				</p>
				<div style="display: flex; gap: 10px; flex-wrap: wrap;">
					<div class="field" style="flex: 1; min-width: 160px;">
						<label class="field-label" for="draftJobRoleId">Job role</label>
						<select class="field-select" id="draftJobRoleId" name="jobRoleId" bind:value={draftJobRoleId} required>
							<option value="">Select role</option>
							{#each data.jobRoles as jr}
								<option value={jr.id}>{jr.name}</option>
							{/each}
						</select>
					</div>
					<div class="field" style="width: 90px;">
						<label class="field-label" for="draftCount">Count</label>
						<input class="field-input" type="number" min="1" id="draftCount" name="countNeeded" bind:value={draftCount} />
					</div>
					<div class="field" style="flex: 1; min-width: 140px;">
						<label class="field-label" for="draftStation">Station</label>
						<input class="field-input" id="draftStation" name="station" placeholder="Kitchen, Dining..." bind:value={draftStation} />
					</div>
				</div>
				<div style="display: flex; gap: 8px; margin-top: 10px;">
					<button class="btn btn-primary" type="submit" disabled={!draftJobRoleId}>Add requirement</button>
					<button class="btn btn-ghost" type="button" onclick={cancelDraft}>Cancel</button>
				</div>
			</form>
		{/if}
	</div>
</div>

<div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 8px;">
	<p class="section-label">Roles Needed</p>
	{#if data.canManage}
		<button class="btn btn-ghost" onclick={() => (showRequirementForm = !showRequirementForm)}>{showRequirementForm ? 'Cancel' : '+ Add role requirement'}</button>
	{/if}
</div>

<Modal open={showRequirementForm} title="Add Role Requirement" onClose={() => (showRequirementForm = false)}>
	<form
		method="POST"
		action="?/addRequirement"
		use:enhance={() => {
			return async ({ update }) => {
				await update();
				showRequirementForm = false;
			};
		}}
	>
		<input type="hidden" name="branchId" value={data.branchId} />
		<div style="display: flex; gap: 10px;">
			<div class="field" style="flex: 1;">
				<label class="field-label" for="jobRoleId">Job role</label>
				<select class="field-select" id="jobRoleId" name="jobRoleId" required>
					<option value="">Select role</option>
					{#each data.jobRoles as jr}
						<option value={jr.id}>{jr.name}</option>
					{/each}
				</select>
			</div>
			<div class="field" style="width: 90px;">
				<label class="field-label" for="countNeeded">Count</label>
				<input class="field-input" type="number" min="1" id="countNeeded" name="countNeeded" value="1" />
			</div>
			<div class="field" style="flex: 1;">
				<label class="field-label" for="station">Station</label>
				<input class="field-input" id="station" name="station" placeholder="Kitchen, Dining..." />
			</div>
		</div>
		<div style="display: flex; gap: 10px;">
			<div class="field" style="flex: 1;">
				<label class="field-label" for="startTime">Start</label>
				<input class="field-input" type="time" id="startTime" name="startTime" required />
			</div>
			<div class="field" style="flex: 1;">
				<label class="field-label" for="endTime">End</label>
				<input class="field-input" type="time" id="endTime" name="endTime" required />
			</div>
		</div>
		{#if data.jobRoles.length === 0}
			<p class="field-hint">No job roles yet - create one on the Roles & Responsibilities page first.</p>
		{/if}
		<button class="btn btn-primary" style="margin-top: 10px;" type="submit" disabled={data.jobRoles.length === 0}>Add requirement</button>
	</form>
</Modal>

{#if data.requirements.length === 0}
	<div class="card" style="min-height: 100px; position: relative; margin-bottom: 20px;">
		<EmptyState message="No role requirements set for this day yet." />
	</div>
{:else}
	<div style="display: flex; flex-direction: column; gap: 8px; margin-bottom: 20px;">
		{#each data.requirements as req (req.id)}
			<div class="card">
				<div class="card-header">
					<span class="card-title">{req.job_roles?.name ?? 'Open slot'} · {formatTime(`2000-01-01T${req.start_time}`, timeFormat)}-{formatTime(`2000-01-01T${req.end_time}`, timeFormat)}{#if req.station} · {req.station}{/if}</span>
					<div style="display: flex; align-items: center; gap: 8px;">
						<span class="shift-dots">
							{#each dotArray(req.filled, req.count_needed) as isFilled, i (i)}
								<span class="dot" class:filled={isFilled}></span>
							{/each}
							{#if req.count_needed > 8}<span class="dot-more">+{req.count_needed - 8}</span>{/if}
						</span>
						<span class="badge {req.filled >= req.count_needed ? 'success' : 'danger'}">{req.filled}/{req.count_needed} filled</span>
						{#if data.canManage}
							<form method="POST" action="?/deleteRequirement" use:enhance>
								<input type="hidden" name="id" value={req.id} />
								<button class="btn btn-ghost icon-btn" title="Delete requirement" type="submit">
									<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
										<path d="M3 6h18M8 6V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2m3 0v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6h14z" />
									</svg>
								</button>
							</form>
						{/if}
					</div>
				</div>
				<div class="card-body">
					{#if req.assignedShifts.length > 0}
						<ul style="list-style: none; margin: 0 0 8px; padding: 0; display: flex; flex-direction: column; gap: 6px;">
							{#each req.assignedShifts as s}
								<li style="display: flex; justify-content: space-between; font-size: 13px;">
									<a href={`/employees/${s.profile_id}`} style="color: inherit; text-decoration: none;">{s.profiles?.full_name}</a>
									{#if data.canManage}
										<form method="POST" action="?/removeShift" use:enhance>
											<input type="hidden" name="id" value={s.id} />
											<button class="btn btn-ghost" type="submit">Remove</button>
										</form>
									{/if}
								</li>
							{/each}
						</ul>
					{/if}

					{#if data.canManage && req.requests.length > 0}
						<div class="requests-panel">
							<p class="panel-label" style="margin-bottom: 6px;">Requested by</p>
							{#each req.requests as r (r.id)}
								<div class="request-row">
									<a href={`/employees/${r.profile_id}`} style="color: inherit; text-decoration: none; font-size: 13px;">{r.profiles?.full_name}</a>
									<div style="display: flex; gap: 6px;">
										<form method="POST" action="?/approveRequest" use:enhance>
											<input type="hidden" name="requestId" value={r.id} />
											<button class="btn btn-primary" type="submit" disabled={req.filled >= req.count_needed}>Approve</button>
										</form>
										<form method="POST" action="?/rejectRequest" use:enhance>
											<input type="hidden" name="requestId" value={r.id} />
											<button class="btn btn-ghost" type="submit">Decline</button>
										</form>
									</div>
								</div>
							{/each}
						</div>
					{/if}

					{#if data.canManage && req.filled < req.count_needed}
						<form method="POST" action="?/manualAssign" use:enhance class="assign-form" style="display: flex; gap: 8px;">
							<input type="hidden" name="requirementId" value={req.id} />
							<select class="field-select" name="profileId" required>
								<option value="">Assign employee...</option>
								{#each data.employees as e}
									<option value={e.id}>{e.full_name}</option>
								{/each}
							</select>
							<button class="btn btn-ghost" type="submit">Assign</button>
						</form>
					{/if}
				</div>
			</div>
		{/each}
	</div>
{/if}

{#if data.unassignedShifts.length > 0}
	<p class="section-label" style="margin-bottom: 8px;">Other Shifts This Day</p>
	<div style="display: flex; flex-direction: column; gap: 6px;">
		{#each data.unassignedShifts as s (s.id)}
			<div class="card">
				<div class="card-body" style="display: flex; justify-content: space-between; align-items: center;">
					<span style="font-size: 13px;">
						<a href={`/employees/${s.profile_id}`} style="color: inherit; text-decoration: none;">{s.profiles?.full_name}</a> · {s.position}
					</span>
					<span style="font-size: 11px; color: var(--muted);">{formatTime(s.start_time, timeFormat)} - {formatTime(s.end_time, timeFormat)}</span>
				</div>
			</div>
		{/each}
	</div>
{/if}

<style>
	.date-nav {
		display: flex;
		align-items: center;
		gap: 8px;
		margin-bottom: 12px;
	}

	.shift-grid-scroll {
		max-height: 60dvh;
		overflow-y: auto;
	}

	.shift-grid {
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
		cursor: crosshair;
		touch-action: none;
		user-select: none;
	}

	.zebra-block {
		position: absolute;
		left: 0;
		right: 0;
		background-image: repeating-linear-gradient(45deg, var(--border) 0, var(--border) 6px, transparent 6px, transparent 14px);
		pointer-events: none;
	}

	.req-block {
		position: absolute;
		border-radius: 6px;
		padding: 4px 8px;
		overflow: hidden;
		font-size: 11px;
		line-height: 1.3;
		background: #fbe9e9;
		border: 1px solid rgba(217, 54, 54, 0.25);
		color: var(--danger);
		display: flex;
		flex-direction: column;
	}

	.req-block.partial {
		background: #fef3c7;
		border-color: #f5c518;
		color: #92720a;
	}

	.req-block.full {
		background: #e5f7ec;
		border-color: rgba(26, 158, 78, 0.3);
		color: var(--success);
	}

	.req-block-label {
		font-weight: 700;
		white-space: nowrap;
		overflow: hidden;
		text-overflow: ellipsis;
	}

	.req-block-fill {
		font-size: 10px;
		opacity: 0.85;
	}

	.resize-handle {
		position: absolute;
		left: 0;
		right: 0;
		height: 8px;
		cursor: ns-resize;
		touch-action: none;
	}

	.resize-handle.top {
		top: -4px;
	}

	.resize-handle.bottom {
		bottom: -4px;
	}

	.req-block.draft {
		background: var(--primary-soft);
		border: 1px dashed var(--primary-dark);
		color: var(--primary-dark);
		left: 2px;
		right: 2px;
		pointer-events: none;
	}

	.draft-form {
		margin-top: 12px;
		padding-top: 12px;
		border-top: 1px solid var(--border-2);
	}

	.date-input {
		width: 150px;
	}

	.requests-panel {
		margin-top: 10px;
		padding-top: 10px;
		border-top: 1px solid var(--border-2);
	}

	.requests-panel + .assign-form {
		margin-top: 10px;
		padding-top: 10px;
		border-top: 1px solid var(--border-2);
	}

	.request-row {
		display: flex;
		justify-content: space-between;
		align-items: center;
		gap: 8px;
		padding: 4px 0;
	}

	.hours-banner {
		font-size: 12.5px;
		color: var(--muted);
		background: var(--surface-2);
		border: 1px solid var(--border-2);
		border-radius: var(--radius-sm);
		padding: 8px 12px;
		margin-bottom: 16px;
	}

	.hours-banner.warn {
		color: var(--danger);
		background: #fbe9e9;
		border-color: rgba(217, 54, 54, 0.25);
	}
</style>
