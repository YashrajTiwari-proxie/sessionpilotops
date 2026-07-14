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

<div class="screen">
	<h1>My Shifts</h1>

	{#if loading}
		<p class="muted">Loading…</p>
	{:else if data}
		<section class="card">
			<p class="muted">{data.branchName ?? 'No branch assigned'}</p>
			{#if data.isClosed}
				<p class="muted">{data.holidayLabel ? `Closed – ${data.holidayLabel}` : 'Closed today'}</p>
			{:else if data.openTime && data.closeTime}
				<p class="muted">Open {data.openTime}–{data.closeTime}</p>
			{/if}

			{#if data.checkinMethod === 'qr'}
				<button class="btn primary" disabled={busy} onclick={() => (scanning = true)}>
					{data.openRecord ? 'Scan to clock out' : 'Scan to clock in'}
				</button>
			{:else if data.openRecord}
				<button class="btn danger" disabled={busy} onclick={() => runAction('clockOut', { id: data?.openRecord?.id })}>
					{busy ? 'Clocking out…' : `Clock out (started ${timeOnly(data.openRecord.clock_in)})`}
				</button>
			{:else}
				<button class="btn primary" disabled={busy || !data.canClockIn} onclick={() => runAction('clockIn')}>
					{busy ? 'Clocking in…' : 'Clock in'}
				</button>
				{#if !data.canClockIn}<p class="muted small">No approved shift right now.</p>{/if}
			{/if}

			{#if actionError}<p class="error">{actionError}</p>{/if}
		</section>

		<section>
			<h2>Today's shifts</h2>
			{#if data.myShiftsToday.length === 0}
				<p class="muted">No shifts scheduled today.</p>
			{:else}
				<ul class="list">
					{#each data.myShiftsToday as shift (shift.id)}
						<li class="card">
							<strong>{timeOnly(shift.start_time)} – {timeOnly(shift.end_time)}</strong>
							<span class="muted">{shift.position ?? ''}{shift.station ? ` · ${shift.station}` : ''}</span>
						</li>
					{/each}
				</ul>
			{/if}
		</section>

		<section>
			<h2>Open shifts today</h2>
			{#if data.requirements.length === 0}
				<p class="muted">Nothing open today.</p>
			{:else}
				<ul class="list">
					{#each data.requirements as req (req.id)}
						<li class="card">
							<strong>{timeOnly(req.start_time)} – {timeOnly(req.end_time)}</strong>
							<span class="muted">{roleName(req.job_roles)} · {req.filled} filled</span>
							{#if req.amAssigned}
								<span class="tag">You're assigned</span>
							{:else if req.myRequest}
								<button class="btn ghost" disabled={busy} onclick={() => runAction('withdrawRequest', { id: req.myRequest?.id })}>
									Withdraw request
								</button>
							{:else}
								<button class="btn ghost" disabled={busy} onclick={() => runAction('requestShift', { requirementId: req.id })}>
									Request shift
								</button>
							{/if}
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

	.list {
		list-style: none;
		margin: 0;
		padding: 0;
		display: flex;
		flex-direction: column;
		gap: 8px;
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

	.btn.ghost {
		background: var(--surface-2, #f2f2f2);
		color: var(--text, #111);
	}

	.btn:disabled {
		opacity: 0.6;
	}

	.tag {
		align-self: flex-start;
		font-size: 11px;
		font-weight: 600;
		color: var(--primary-dark, #111);
		background: var(--primary-soft, #eee);
		padding: 3px 8px;
		border-radius: 999px;
	}
</style>
