<script lang="ts">
	import { api } from '$lib/api';
	import QrScanner from '$shared/components/QrScanner.svelte';

	type JobRole = { name: string };

	type MyShiftsData = {
		branchName: string | null;
		checkinMethod: 'pin' | 'qr';
		openRecord: { id: string; clock_in: string } | null;
		openTime: string | null;
		closeTime: string | null;
		isClosed: boolean;
		holidayLabel: string | null;
		canClockIn: boolean;
		myShiftsToday: { id: string; start_time: string; end_time: string; position: string | null; station: string | null }[];
		requirements: {
			id: string;
			start_time: string;
			end_time: string;
			job_roles: JobRole | JobRole[] | null;
			filled: number;
			amAssigned: boolean;
			myRequest: { id: string; status: string } | null;
		}[];
	};

	let data = $state<MyShiftsData | null>(null);
	let loading = $state(true);
	let actionError = $state<string | null>(null);
	let busy = $state(false);
	let scanning = $state(false);

	async function load() {
		loading = true;
		try {
			data = await api.get<MyShiftsData>('/api/mobile/my-shifts');
		} finally {
			loading = false;
		}
	}

	$effect(() => {
		load();
	});

	function roleName(jobRoles: JobRole | JobRole[] | null) {
		const r = Array.isArray(jobRoles) ? jobRoles[0] : jobRoles;
		return r?.name ?? 'Role';
	}

	function timeOnly(iso: string) {
		return new Date(iso).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
	}

	async function runAction(action: string, body: Record<string, unknown> = {}) {
		actionError = null;
		busy = true;
		try {
			await api.post('/api/mobile/my-shifts', { action, ...body });
			await load();
		} catch (err) {
			actionError = err instanceof Error ? err.message : 'Something went wrong.';
		} finally {
			busy = false;
		}
	}

	async function onQrResult(payload: string) {
		scanning = false;
		actionError = null;
		busy = true;
		try {
			await api.post('/api/mobile/qr-checkin', { payload });
			await load();
		} catch (err) {
			actionError = err instanceof Error ? err.message : 'Something went wrong.';
		} finally {
			busy = false;
		}
	}
</script>

<div class="page-header">
	<div>
		<h1 class="page-title">My Shifts</h1>
	</div>
</div>

{#if loading}
	<p class="empty-state">Loading…</p>
{:else if data}
	<div class="card">
		<div class="card-body clock-body">
			<p class="page-sub">{data.branchName ?? 'No branch assigned'}</p>
			{#if data.isClosed}
				<p class="page-sub">{data.holidayLabel ? `Closed – ${data.holidayLabel}` : 'Closed today'}</p>
			{:else if data.openTime && data.closeTime}
				<p class="page-sub">Open {data.openTime}–{data.closeTime}</p>
			{/if}

			{#if data.checkinMethod === 'qr'}
				<button class="btn btn-primary full-width" style="margin-top: 6px;" disabled={busy} onclick={() => (scanning = true)}>
					{data.openRecord ? 'Scan to clock out' : 'Scan to clock in'}
				</button>
			{:else if data.openRecord}
				<button class="btn btn-danger full-width" style="margin-top: 6px;" disabled={busy} onclick={() => runAction('clockOut', { id: data?.openRecord?.id })}>
					{busy ? 'Clocking out…' : `Clock out (started ${timeOnly(data.openRecord.clock_in)})`}
				</button>
			{:else}
				<button class="btn btn-primary full-width" style="margin-top: 6px;" disabled={busy || !data.canClockIn} onclick={() => runAction('clockIn')}>
					{busy ? 'Clocking in…' : 'Clock in'}
				</button>
				{#if !data.canClockIn}<p class="field-hint" style="margin-top: 6px;">No approved shift right now.</p>{/if}
			{/if}

			{#if actionError}<p class="field-error" style="margin-top: 10px;">{actionError}</p>{/if}
		</div>
	</div>

	<div class="card" style="margin-top: 20px;">
		<div class="card-header"><span class="card-title">Today's Shifts</span></div>
		<div class="card-body" style="padding: 0;">
			{#if data.myShiftsToday.length === 0}
				<p class="empty-state">No shifts scheduled today.</p>
			{:else}
				{#each data.myShiftsToday as shift (shift.id)}
					<div class="list-row">
						<div>
							<p class="row-title">{timeOnly(shift.start_time)} – {timeOnly(shift.end_time)}</p>
							<p class="row-meta">{shift.position ?? ''}{shift.station ? ` · ${shift.station}` : ''}</p>
						</div>
					</div>
				{/each}
			{/if}
		</div>
	</div>

	<div class="card" style="margin-top: 14px;">
		<div class="card-header"><span class="card-title">Open Shifts Today</span></div>
		<div class="card-body" style="padding: 0;">
			{#if data.requirements.length === 0}
				<p class="empty-state">Nothing open today.</p>
			{:else}
				{#each data.requirements as req (req.id)}
					<div class="list-row">
						<div>
							<p class="row-title">{timeOnly(req.start_time)} – {timeOnly(req.end_time)}</p>
							<p class="row-meta">{roleName(req.job_roles)} · {req.filled} filled</p>
						</div>
						{#if req.amAssigned}
							<span class="badge success">Assigned</span>
						{:else if req.myRequest}
							<button class="btn btn-ghost" disabled={busy} onclick={() => runAction('withdrawRequest', { id: req.myRequest?.id })}>Withdraw</button>
						{:else}
							<button class="btn btn-ghost" disabled={busy} onclick={() => runAction('requestShift', { requirementId: req.id })}>Request</button>
						{/if}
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
	.clock-body {
		display: flex;
		flex-direction: column;
	}
</style>
