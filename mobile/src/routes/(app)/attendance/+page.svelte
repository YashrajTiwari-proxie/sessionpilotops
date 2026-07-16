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

<div class="page-header">
	<div>
		<h1 class="page-title">Attendance</h1>
	</div>
</div>

{#if loading}
	<p class="empty-state">Loading…</p>
{:else if data}
	<div class="card">
		<div class="card-body">
			<p class="page-sub" style="margin-bottom: 10px;">{data.myBranchName ?? 'No branch assigned'}</p>

			{#if data.checkinMethod === 'qr'}
				<button class="btn btn-primary full-width" disabled={busy} onclick={() => (scanning = true)}>
					{data.openRecord ? 'Scan to clock out' : 'Scan to clock in'}
				</button>
				{#if scanMessage}<p class="field-hint" style="margin-top: 6px;">{scanMessage}</p>{/if}
			{:else if data.openRecord}
				<button class="btn btn-danger full-width" disabled={busy} onclick={() => runAction('clockOut', { id: data?.openRecord?.id })}>
					{busy ? 'Clocking out…' : `Clock out (started ${fmtTime(data.openRecord.clock_in)})`}
				</button>
			{:else}
				<button class="btn btn-primary full-width" disabled={busy} onclick={() => runAction('clockIn')}>
					{busy ? 'Clocking in…' : 'Clock in'}
				</button>
			{/if}

			{#if error}<p class="field-error" style="margin-top: 10px;">{error}</p>{/if}
		</div>
	</div>

	<div class="stat-row two-up">
		<div class="stat-tile">
			<div class="stat-top"><span class="stat-label">This Week</span></div>
			<span class="stat-number">{fmtHours(data.weekMinutes)}</span>
			<span class="stat-caption">hours worked</span>
		</div>
		<div class="stat-tile">
			<div class="stat-top"><span class="stat-label">Days Worked</span></div>
			<span class="stat-number">{data.weekDays}</span>
			<span class="stat-caption">this week</span>
		</div>
	</div>

	<div class="card" style="margin-top: 20px;">
		<div class="card-header"><span class="card-title">Recent History</span></div>
		<div class="card-body" style="padding: 0;">
			{#if data.history.length === 0}
				<p class="empty-state">No attendance records yet.</p>
			{:else}
				{#each data.history as record (record.id)}
					<div class="list-row">
						<div>
							<p class="row-title">{fmtDate(record.clock_in)}</p>
							<p class="row-meta">{fmtTime(record.clock_in)} – {record.clock_out ? fmtTime(record.clock_out) : 'now'}</p>
						</div>
						{#if record.status === 'late'}<span class="badge danger">late</span>{/if}
					</div>
				{/each}
			{/if}
		</div>
	</div>
{/if}

{#if scanning}
	<QrScanner
		onResult={onQrResult}
		onClose={() => (scanning = false)}
		deniedMessage="Couldn't access the camera. Enable camera access for SessionPilot OPS in your device Settings, then try again."
	/>
{/if}

<style>
	.stat-row.two-up {
		grid-template-columns: repeat(2, 1fr);
	}
</style>
