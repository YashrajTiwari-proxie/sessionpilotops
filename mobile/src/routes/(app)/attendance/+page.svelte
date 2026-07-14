<script lang="ts">
	import { api } from '$lib/api';
	import QrScanner from '$shared/components/QrScanner.svelte';

	type AttendanceRecord = {
		id: string;
		clock_in: string;
		clock_out: string | null;
		status: string;
	};

	type AttendanceData = {
		openRecord: AttendanceRecord | null;
		history: AttendanceRecord[];
		weekMinutes: number;
		weekDays: number;
		checkinMethod: 'pin' | 'qr';
		myBranchName: string | null;
	};

	let data = $state<AttendanceData | null>(null);
	let loading = $state(true);
	let busy = $state(false);
	let error = $state<string | null>(null);
	let scanning = $state(false);
	let scanMessage = $state<string | null>(null);

	async function load() {
		loading = true;
		try {
			data = await api.get<AttendanceData>('/api/mobile/attendance');
		} finally {
			loading = false;
		}
	}

	$effect(() => {
		load();
	});

	function fmtTime(iso: string) {
		return new Date(iso).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
	}

	function fmtDate(iso: string) {
		return new Date(iso).toLocaleDateString([], { month: 'short', day: 'numeric' });
	}

	function fmtHours(minutes: number) {
		return `${Math.floor(minutes / 60)}h ${minutes % 60}m`;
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
			const result = await api.post<{ punched: 'in' | 'out' }>('/api/mobile/qr-checkin', { payload });
			scanMessage = result.punched === 'in' ? 'Clocked in.' : 'Clocked out.';
			await load();
		} catch (err) {
			error = err instanceof Error ? err.message : 'Something went wrong.';
		} finally {
			busy = false;
		}
	}
</script>

<div class="screen">
	<h1>Attendance</h1>

	{#if loading}
		<p class="muted">Loading…</p>
	{:else if data}
		<section class="card">
			<p class="muted">{data.myBranchName ?? 'No branch assigned'}</p>

			{#if data.checkinMethod === 'qr'}
				<button class="btn primary" disabled={busy} onclick={() => (scanning = true)}>
					{data.openRecord ? 'Scan to clock out' : 'Scan to clock in'}
				</button>
				{#if scanMessage}<p class="muted small">{scanMessage}</p>{/if}
			{:else if data.openRecord}
				<button class="btn danger" disabled={busy} onclick={() => runAction('clockOut', { id: data?.openRecord?.id })}>
					{busy ? 'Clocking out…' : `Clock out (started ${fmtTime(data.openRecord.clock_in)})`}
				</button>
			{:else}
				<button class="btn primary" disabled={busy} onclick={() => runAction('clockIn')}>
					{busy ? 'Clocking in…' : 'Clock in'}
				</button>
			{/if}

			{#if error}<p class="error">{error}</p>{/if}
		</section>

		<section class="tiles">
			<div class="tile">
				<span class="tile-value">{fmtHours(data.weekMinutes)}</span>
				<span class="tile-label">This week</span>
			</div>
			<div class="tile">
				<span class="tile-value">{data.weekDays}</span>
				<span class="tile-label">Days worked</span>
			</div>
		</section>

		<section>
			<h2>Recent history</h2>
			{#if data.history.length === 0}
				<p class="muted">No attendance records yet.</p>
			{:else}
				<ul class="list">
					{#each data.history as record (record.id)}
						<li class="card row">
							<span>{fmtDate(record.clock_in)}</span>
							<span>{fmtTime(record.clock_in)} – {record.clock_out ? fmtTime(record.clock_out) : 'now'}</span>
							{#if record.status === 'late'}<span class="tag late">late</span>{/if}
						</li>
					{/each}
				</ul>
			{/if}
		</section>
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
	h1 {
		font-size: 20px;
		margin: 0;
	}
	h2 {
		font-size: 14px;
		margin: 0 0 8px;
		color: var(--text-2, #444);
	}
	.card {
		background: var(--surface, #fff);
		border: 1px solid var(--border, #eee);
		border-radius: var(--radius-sm, 10px);
		padding: 14px;
		display: flex;
		flex-direction: column;
		gap: 8px;
	}
	.card.row {
		flex-direction: row;
		align-items: center;
		justify-content: space-between;
	}
	.list {
		list-style: none;
		margin: 0;
		padding: 0;
		display: flex;
		flex-direction: column;
		gap: 8px;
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
	.muted {
		color: var(--muted-2, #888);
		font-size: 13px;
		margin: 0;
	}
	.muted.small {
		font-size: 12px;
	}
	.error {
		color: var(--danger, #c0392b);
		font-size: 13px;
		margin: 0;
	}
	.btn {
		padding: 12px;
		border-radius: var(--radius-sm, 8px);
		border: none;
		font-size: 14px;
		font-weight: 600;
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
	}
	.tag.late {
		background: var(--danger-soft, #fbdcd7);
		color: var(--danger, #c0392b);
	}
</style>
