<script lang="ts">
	import { enhance } from '$app/forms';
	import Modal from '$lib/components/Modal.svelte';
	import { formatTime } from '$lib/time';
	import type { Shift, Attendance } from '$lib/types';

	let {
		shiftsByDate,
		attendanceByDate,
		isCheckedInNow = false,
		calendarMonth,
		timeFormat = '24h'
	}: {
		shiftsByDate: Record<string, Shift[]>;
		attendanceByDate: Record<string, Attendance[]>;
		isCheckedInNow?: boolean;
		calendarMonth: string;
		timeFormat?: '24h' | '12h';
	} = $props();

	const ROW_HEIGHT = 40;
	const WEEKDAY_LABELS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

	let selectedDate = $state<string | null>(null);
	let editingShiftId = $state<string | null>(null);
	let addingNew = $state(false);
	let showQuickAdd = $state(false);
	let now = $state(new Date());

	const todayKey = new Date().toISOString().slice(0, 10);

	$effect(() => {
		if (selectedDate !== todayKey) return;
		const hasOpenToday = (attendanceByDate[selectedDate] ?? []).some((a) => !a.clock_out);
		if (!hasOpenToday) return;
		const t = setInterval(() => (now = new Date()), 30000);
		return () => clearInterval(t);
	});

	function shiftMonthKey(monthKey: string, delta: number) {
		const [y, m] = monthKey.split('-').map(Number);
		const d = new Date(y, m - 1 + delta, 1);
		return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
	}

	let monthCells = $derived.by(() => {
		const [y, m] = calendarMonth.split('-').map(Number);
		const firstDay = new Date(y, m - 1, 1);
		const daysInMonth = new Date(y, m, 0).getDate();
		const startWeekday = firstDay.getDay();
		const cells: ({ day: number; dateKey: string } | null)[] = [];
		for (let i = 0; i < startWeekday; i++) cells.push(null);
		for (let d = 1; d <= daysInMonth; d++) {
			cells.push({ day: d, dateKey: `${y}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}` });
		}
		return cells;
	});

	let monthLabel = $derived(new Date(`${calendarMonth}-01T00:00:00`).toLocaleDateString(undefined, { month: 'long', year: 'numeric' }));

	let selectedShifts = $derived(selectedDate ? shiftsByDate[selectedDate] ?? [] : []);
	let selectedAttendance = $derived(selectedDate ? attendanceByDate[selectedDate] ?? [] : []);
	let selectedDateLabel = $derived(
		selectedDate ? new Date(`${selectedDate}T00:00:00`).toLocaleDateString(undefined, { weekday: 'long', day: 'numeric', month: 'long' }) : ''
	);

	function timeInputValue(iso: string) {
		const d = new Date(iso);
		return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
	}

	function fracFromTop(top: number, height: number) {
		return `top: ${top}px; height: ${Math.max(height, 20)}px;`;
	}

	function blockStyle(shift: Shift, dateKey: string) {
		const start = new Date(shift.start_time);
		const startFrac = start.getHours() + start.getMinutes() / 60;
		let endFrac = 24;
		if (shift.end_time.slice(0, 10) === dateKey) {
			const end = new Date(shift.end_time);
			endFrac = end.getHours() + end.getMinutes() / 60;
		}
		return fracFromTop(startFrac * ROW_HEIGHT, (endFrac - startFrac) * ROW_HEIGHT);
	}

	/** A session spanning midnight renders as two pieces: the start day gets clock-in→24:00, the day it ends
	 * (or, if still open, today) gets 00:00→clock-out/now - so it never disappears from either day's view. */
	function attendanceBlockStyle(record: Attendance, dateKey: string) {
		const startsOnThisDay = record.clock_in.slice(0, 10) === dateKey;
		let startFrac = 0;
		if (startsOnThisDay) {
			const start = new Date(record.clock_in);
			startFrac = start.getHours() + start.getMinutes() / 60;
		}

		let endFrac = 24;
		if (record.clock_out && record.clock_out.slice(0, 10) === dateKey) {
			const end = new Date(record.clock_out);
			endFrac = end.getHours() + end.getMinutes() / 60;
		} else if (!record.clock_out && dateKey === todayKey) {
			endFrac = now.getHours() + now.getMinutes() / 60 + now.getSeconds() / 3600;
		}
		return fracFromTop(startFrac * ROW_HEIGHT, (endFrac - startFrac) * ROW_HEIGHT);
	}

	function isLive(record: Attendance) {
		return !record.clock_out;
	}

	function isContinuationOnDay(record: Attendance, dateKey: string) {
		return record.clock_in.slice(0, 10) !== dateKey;
	}

	function openDate(dateKey: string) {
		selectedDate = dateKey;
		editingShiftId = null;
		addingNew = false;
	}

	function closeModal() {
		selectedDate = null;
		editingShiftId = null;
		addingNew = false;
	}
</script>

<div class="cal-header">
	<a class="btn btn-ghost cal-nav-btn" href={`?month=${shiftMonthKey(calendarMonth, -1)}`}>←</a>
	<span class="cal-month-label">{monthLabel}</span>
	<a class="btn btn-ghost cal-nav-btn" href={`?month=${shiftMonthKey(calendarMonth, 1)}`}>→</a>
</div>

<div class="cal-grid">
	{#each WEEKDAY_LABELS as label}
		<div class="cal-weekday">{label[0]}</div>
	{/each}
	{#each monthCells as cell}
		{#if cell === null}
			<div class="cal-cell cal-cell-empty"></div>
		{:else}
			{@const shifts = shiftsByDate[cell.dateKey] ?? []}
			{@const attendance = attendanceByDate[cell.dateKey] ?? []}
			<button
				class="cal-cell"
				class:today={cell.dateKey === todayKey}
				class:live-now={cell.dateKey === todayKey && isCheckedInNow}
				type="button"
				onclick={() => openDate(cell.dateKey)}
			>
				<span class="cal-day-num">{cell.day}</span>
				{#if attendance.length > 0}
					<span class="cal-shift-dot worked"></span>
				{:else if shifts.length > 0}
					<span class="cal-shift-dot"></span>
				{/if}
			</button>
		{/if}
	{/each}
</div>

<button class="btn btn-ghost cal-add-btn" type="button" onclick={() => (showQuickAdd = true)}>+ Add shift</button>

<Modal open={showQuickAdd} title="Add Shift" onClose={() => (showQuickAdd = false)}>
	<form
		method="POST"
		action="?/addShift"
		use:enhance={() => {
			return async ({ update }) => {
				await update();
				showQuickAdd = false;
			};
		}}
		class="shift-edit-form"
	>
		<div class="field" style="margin-top: 0; flex: 1 1 100%;">
			<label class="field-label" for="quick-date">Date</label>
			<input class="field-input" type="date" id="quick-date" name="date" required />
		</div>
		<div class="field" style="margin-top: 0;">
			<label class="field-label" for="quick-start">Start</label>
			<input class="field-input" type="time" id="quick-start" name="startTime" required />
		</div>
		<div class="field" style="margin-top: 0;">
			<label class="field-label" for="quick-end">End</label>
			<input class="field-input" type="time" id="quick-end" name="endTime" required />
		</div>
		<button class="btn btn-primary" type="submit">Add</button>
	</form>
</Modal>

<Modal open={selectedDate !== null} title={selectedDateLabel} onClose={closeModal}>
	{#if selectedDate}
		{#if selectedAttendance.some(isLive)}
			<div class="onsite-banner">🟢 Onsite now</div>
		{/if}

		<div class="block-legend">
			<span class="legend-item"><span class="legend-swatch shift"></span> Scheduled</span>
			<span class="legend-item"><span class="legend-swatch worked"></span> Worked</span>
		</div>

		<div class="day-grid-scroll">
			<div class="day-grid" style={`--row-h: ${ROW_HEIGHT}px;`}>
				{#each Array(24) as _, h}
					<span class="hour-label" style={`grid-row: ${h + 1}; grid-column: 1;`}>{String(h).padStart(2, '0')}:00</span>
				{/each}
				<div class="day-column" style={`grid-column: 2; grid-row: 1 / span 24; height: ${24 * ROW_HEIGHT}px;`}>
					{#each selectedShifts as shift (shift.id)}
						<button
							class="shift-block"
							class:selected={editingShiftId === shift.id}
							style={blockStyle(shift, selectedDate)}
							type="button"
							onclick={() => {
								editingShiftId = editingShiftId === shift.id ? null : shift.id;
								addingNew = false;
							}}
						>
							{formatTime(shift.start_time, timeFormat)} – {formatTime(shift.end_time, timeFormat)}
						</button>
					{/each}
					{#each selectedAttendance as record (record.id)}
						<div class="attendance-block" class:live={isLive(record)} style={attendanceBlockStyle(record, selectedDate)}>
							{#if isLive(record)}
								Onsite now · since {formatTime(record.clock_in, timeFormat)}
							{:else if isContinuationOnDay(record, selectedDate)}
								Until {formatTime(record.clock_out ?? '', timeFormat)} (from previous day)
							{:else}
								{formatTime(record.clock_in, timeFormat)} – {record.clock_out ? formatTime(record.clock_out, timeFormat) : '—'}
							{/if}
						</div>
					{/each}
				</div>
			</div>
		</div>

		{#each selectedShifts as shift (shift.id)}
			{#if editingShiftId === shift.id}
				<form
					method="POST"
					action="?/updateShiftTime"
					use:enhance={() => {
						return async ({ update }) => {
							await update();
							editingShiftId = null;
						};
					}}
					class="shift-edit-form"
				>
					<input type="hidden" name="shiftId" value={shift.id} />
					<input type="hidden" name="date" value={selectedDate} />
					<div class="field" style="margin-top: 0;">
						<label class="field-label" for={`start-${shift.id}`}>Start</label>
						<input class="field-input" type="time" id={`start-${shift.id}`} name="startTime" value={timeInputValue(shift.start_time)} required />
					</div>
					<div class="field" style="margin-top: 0;">
						<label class="field-label" for={`end-${shift.id}`}>End</label>
						<input class="field-input" type="time" id={`end-${shift.id}`} name="endTime" value={timeInputValue(shift.end_time)} required />
					</div>
					<button class="btn btn-primary" type="submit">Save</button>
					<button class="btn btn-ghost" type="button" onclick={() => (editingShiftId = null)}>Cancel</button>
				</form>
				<form
					method="POST"
					action="?/deleteShift"
					use:enhance={() => {
						return async ({ update }) => {
							await update();
							editingShiftId = null;
						};
					}}
					style="margin-top: 6px;"
				>
					<input type="hidden" name="shiftId" value={shift.id} />
					<button class="btn btn-ghost" type="submit" style="color: var(--danger);">Remove this shift</button>
				</form>
			{/if}
		{/each}

		{#if addingNew}
			<form
				method="POST"
				action="?/addShift"
				use:enhance={() => {
					return async ({ update }) => {
						await update();
						addingNew = false;
					};
				}}
				class="shift-edit-form"
			>
				<input type="hidden" name="date" value={selectedDate} />
				<div class="field" style="margin-top: 0;">
					<label class="field-label" for="new-start">Start</label>
					<input class="field-input" type="time" id="new-start" name="startTime" required />
				</div>
				<div class="field" style="margin-top: 0;">
					<label class="field-label" for="new-end">End</label>
					<input class="field-input" type="time" id="new-end" name="endTime" required />
				</div>
				<button class="btn btn-primary" type="submit">Add</button>
				<button class="btn btn-ghost" type="button" onclick={() => (addingNew = false)}>Cancel</button>
			</form>
		{:else if editingShiftId === null}
			<button class="btn btn-ghost" style="margin-top: 10px;" type="button" onclick={() => (addingNew = true)}>+ Add a shift</button>
		{/if}
	{/if}
</Modal>

<style>
	.cal-header {
		display: flex;
		align-items: center;
		justify-content: center;
		gap: 8px;
		margin-bottom: 6px;
	}

	.cal-nav-btn {
		width: 22px;
		height: 22px;
		padding: 0;
		font-size: 11px;
	}

	.cal-month-label {
		font-size: 11px;
		font-weight: 600;
		min-width: 90px;
		text-align: center;
	}

	.cal-grid {
		display: grid;
		grid-template-columns: repeat(7, 1fr);
		gap: 2px;
	}

	.cal-weekday {
		font-size: 8.5px;
		font-weight: 600;
		color: var(--muted-2);
		text-align: center;
		text-transform: uppercase;
		padding-bottom: 2px;
	}

	.cal-cell {
		aspect-ratio: 1;
		display: flex;
		flex-direction: column;
		align-items: center;
		justify-content: center;
		gap: 1px;
		border: 1px solid transparent;
		border-radius: 5px;
		background: var(--surface-2);
		cursor: pointer;
		padding: 0;
	}

	.cal-cell:hover {
		background: var(--primary-soft);
	}

	.cal-cell-empty {
		border: none;
		background: none;
		cursor: default;
	}

	.cal-cell.today {
		border-color: var(--primary-dark);
	}

	.cal-cell.live-now {
		border-color: var(--success);
		box-shadow: 0 0 0 0 rgba(26, 158, 78, 0.5);
		animation: cal-pulse 1.6s infinite;
	}

	@keyframes cal-pulse {
		0% {
			box-shadow: 0 0 0 0 rgba(26, 158, 78, 0.5);
		}
		100% {
			box-shadow: 0 0 0 4px rgba(26, 158, 78, 0);
		}
	}

	.cal-day-num {
		font-size: 9.5px;
		font-weight: 600;
	}

	.cal-shift-dot {
		width: 4px;
		height: 4px;
		border-radius: 50%;
		background: var(--primary-dark);
	}

	.cal-shift-dot.worked {
		background: var(--success);
	}

	.cal-add-btn {
		width: 100%;
		margin-top: 8px;
		font-size: 11px;
		height: 28px;
	}

	.day-grid-scroll {
		max-height: 50dvh;
		overflow-y: auto;
		margin-bottom: 12px;
		border: 1px solid var(--border-2);
		border-radius: var(--radius-sm);
	}

	.day-grid {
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
		background-image: repeating-linear-gradient(to bottom, var(--border) 0, var(--border) 1px, transparent 1px, transparent var(--row-h, 40px));
	}

	.shift-block {
		position: absolute;
		left: 2px;
		width: calc(50% - 4px);
		border-radius: 6px;
		padding: 3px 6px;
		font-size: 10.5px;
		font-weight: 600;
		text-align: left;
		background: var(--primary-soft);
		border: 1px solid var(--primary-dark);
		color: var(--primary-dark);
		cursor: pointer;
		overflow: hidden;
	}

	.shift-block.selected {
		background: var(--primary-dark);
		color: #fff;
	}

	.attendance-block {
		position: absolute;
		left: calc(50% + 2px);
		width: calc(50% - 4px);
		border-radius: 6px;
		padding: 3px 6px;
		font-size: 10.5px;
		font-weight: 600;
		text-align: left;
		background: #e5f7ec;
		border: 1px solid var(--success);
		color: var(--success);
		overflow: hidden;
	}

	.attendance-block.live {
		box-shadow: 0 0 0 0 rgba(26, 158, 78, 0.45);
		animation: attendance-pulse 1.8s infinite;
	}

	@keyframes attendance-pulse {
		0% {
			box-shadow: 0 0 0 0 rgba(26, 158, 78, 0.45);
		}
		100% {
			box-shadow: 0 0 0 3px rgba(26, 158, 78, 0);
		}
	}

	.onsite-banner {
		font-size: 12px;
		font-weight: 600;
		color: var(--success);
		background: #e5f7ec;
		border-radius: var(--radius-sm);
		padding: 6px 10px;
		margin-bottom: 8px;
	}

	.block-legend {
		display: flex;
		gap: 12px;
		margin-bottom: 6px;
	}

	.legend-item {
		display: inline-flex;
		align-items: center;
		gap: 5px;
		font-size: 11px;
		color: var(--muted);
	}

	.legend-swatch {
		width: 9px;
		height: 9px;
		border-radius: 3px;
		background: var(--primary-soft);
		border: 1px solid var(--primary-dark);
	}

	.legend-swatch.worked {
		background: #e5f7ec;
		border-color: var(--success);
	}

	.shift-edit-form {
		display: flex;
		gap: 10px;
		align-items: flex-end;
		flex-wrap: wrap;
		margin-bottom: 6px;
	}
</style>
