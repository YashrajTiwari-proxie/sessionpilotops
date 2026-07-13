<script lang="ts">
	import { page } from '$app/state';
	import { goto, invalidateAll } from '$app/navigation';
	import { enhance } from '$app/forms';
	import EmptyState from '$lib/components/EmptyState.svelte';
	import { formatTime } from '$lib/time';
	import QrScanner from '$lib/components/QrScanner.svelte';
	import type { ActionData, PageData } from './$types';

	let { data, form }: { data: PageData; form: ActionData } = $props();
	let timeFormat = $derived(data.restaurant?.time_format ?? '24h');
	let showKiosk = $state(false);
	let copiedFor = $state<string | null>(null);

	let now = $state(new Date());
	$effect(() => {
		if (!data.canManage || data.onSiteNow.length === 0) return;
		const t = setInterval(() => (now = new Date()), 30000);
		return () => clearInterval(t);
	});

	function liveDuration(clockIn: string) {
		const ms = now.getTime() - new Date(clockIn).getTime();
		const hours = Math.floor(ms / 3600000);
		const minutes = Math.floor((ms % 3600000) / 60000);
		return `${hours}h ${minutes}m`;
	}

	let reportStart = $state(data.reportStart);
	let reportEnd = $state(data.reportEnd);
	let reportBranchId = $state(data.reportBranchId);

	function applyReportFilters() {
		const params = new URLSearchParams();
		params.set('start', reportStart);
		params.set('end', reportEnd);
		if (reportBranchId) params.set('branch', reportBranchId);
		goto(`/attendance?${params}`, { keepFocus: true, noScroll: true });
	}

	let exportHref = $derived(
		`/attendance/export?start=${data.reportStart}&end=${data.reportEnd}${data.reportBranchId ? `&branch=${data.reportBranchId}` : ''}`
	);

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

	function duration(clockIn: string, clockOut: string | null) {
		if (!clockOut) return '—';
		const ms = new Date(clockOut).getTime() - new Date(clockIn).getTime();
		const hours = Math.floor(ms / 3600000);
		const minutes = Math.round((ms % 3600000) / 60000);
		return `${hours}h ${minutes}m`;
	}

	function kioskUrl(token: string) {
		return `${page.url.origin}/kiosk/${token}`;
	}

	async function copyKioskLink(branchId: string, token: string) {
		await navigator.clipboard.writeText(kioskUrl(token));
		copiedFor = branchId;
		setTimeout(() => (copiedFor = null), 2000);
	}
</script>

<svelte:head>
	<title>Attendance - SessionPilot OPS</title>
</svelte:head>

<div class="page-header">
	<div>
		<h1 class="page-title">Attendance</h1>
		<p class="page-sub">Clock in and out, and review working hours.</p>
	</div>
	<div style="display: flex; gap: 8px;">
		{#if data.canManage && data.branches.length > 0}
			<button class="btn btn-ghost" type="button" onclick={() => (showKiosk = !showKiosk)}>
				{showKiosk ? 'Hide' : 'Show'} kiosk links
			</button>
		{/if}
		<a class="btn btn-ghost" href="/payroll">Payroll & Hours</a>
	</div>
</div>

{#if showKiosk}
	<div class="card" style="margin-bottom: 16px;">
		<div class="card-header"><span class="card-title">Time clock kiosk links</span></div>
		<div class="card-body">
			{#each data.branches as branch (branch.id)}
				<div class="kiosk-link-box">
					<div style="min-width: 0; flex: 1;">
						<p class="panel-label" style="margin-bottom: 3px;">{branch.name}</p>
						<p class="kiosk-url">{kioskUrl(branch.kiosk_token)}</p>
					</div>
					<button class="btn btn-ghost" type="button" onclick={() => copyKioskLink(branch.id, branch.kiosk_token)}>
						{copiedFor === branch.id ? 'Copied!' : 'Copy link'}
					</button>
				</div>
			{/each}
			<a href="/restaurants" class="field-hint" style="display: inline-block; margin-top: 4px;">Manage branches & reset links →</a>
		</div>
	</div>
{/if}

{#if form?.error}
	<p class="field-error" style="margin-bottom: 14px;">{form.error}</p>
{/if}
{#if qrError}<p class="field-error" style="margin-bottom: 14px;">{qrError}</p>{/if}
{#if qrResult}
	<p class="field-hint" style="margin-bottom: 14px; color: var(--success);">
		{qrResult.punched === 'in' ? `Clocked in${qrResult.late ? ' (late)' : ''}.` : `Clocked out - worked ${qrResult.workedMinutes ?? 0}m.`}
	</p>
{/if}

<div style="display: flex; gap: 14px; flex-wrap: wrap; margin-bottom: 20px; align-items: stretch;">
	<div class="card" style="flex: 1; min-width: 240px; max-width: 400px;">
		<div class="card-body" style="text-align: center; padding: 20px; display: flex; flex-direction: column; justify-content: center; gap: 10px;">
			{#if data.checkinMethod === 'qr'}
				<p style="font-size: 12px; color: var(--muted);">
					{data.myBranchName} uses QR check-in - scan the code displayed there to {data.openRecord ? 'clock out' : 'clock in'}.
				</p>
				<button class="btn btn-primary full-width" type="button" onclick={() => (showScanner = true)}>
					{data.openRecord ? 'Scan to clock out' : 'Scan to clock in'}
				</button>
			{:else if data.openRecord}
				<p style="font-size: 12px; color: var(--muted); margin-bottom: 10px;">
					Clocked in at {formatTime(data.openRecord.clock_in, timeFormat)}
				</p>
				<form method="POST" action="?/clockOut" use:enhance>
					<input type="hidden" name="id" value={data.openRecord.id} />
					<button class="btn btn-danger full-width" type="submit">Clock out</button>
				</form>
			{:else}
				<form method="POST" action="?/clockIn" use:enhance>
					<button class="btn btn-primary full-width" type="submit">Clock in</button>
				</form>
			{/if}
		</div>
	</div>
	<div class="stat-tile" style="flex: 1; min-width: 160px; max-width: 240px;">
		<span class="stat-label">My hours this week</span>
		<span class="stat-number">{(data.weekMinutes / 60).toFixed(1)}</span>
		<span class="stat-caption">{data.weekDays} day{data.weekDays === 1 ? '' : 's'} worked</span>
	</div>
</div>

{#if data.canManage}
	<p class="section-label" style="margin-bottom: 8px;">On Site Now · {data.onSiteNow.length}</p>
	{#if data.onSiteNow.length === 0}
		<div class="card" style="min-height: 80px; position: relative; margin-bottom: 20px;">
			<EmptyState message="No one is clocked in right now." />
		</div>
	{:else}
		<div class="onsite-grid">
			{#each data.onSiteNow as record (record.id)}
				<div class="card onsite-card">
					<div class="card-body">
						<div style="display: flex; justify-content: space-between; align-items: flex-start; gap: 8px;">
							<div style="min-width: 0;">
								<a href={`/employees/${record.profile_id}`} class="onsite-name">{record.profiles?.full_name}</a>
								<p class="row-meta">{record.branches?.name ?? '—'}</p>
							</div>
							<span class="onsite-pulse-dot"></span>
						</div>
						<p class="onsite-since">Since {formatTime(record.clock_in, timeFormat)} · {liveDuration(record.clock_in)}</p>
						{#if data.canForceClockOut}
							<form method="POST" action="?/forceClockOut" use:enhance style="margin-top: 8px;">
								<input type="hidden" name="id" value={record.id} />
								<button class="btn btn-ghost" style="width: 100%; height: 28px; font-size: 12px;" type="submit">Clock out</button>
							</form>
						{/if}
					</div>
				</div>
			{/each}
		</div>
	{/if}

	<div class="page-header" style="margin-top: 4px;">
		<p class="section-label" style="margin-bottom: 0;">Attendance Report</p>
		<a class="btn btn-ghost" href={exportHref}>
			<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
				<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4M7 10l5 5 5-5M12 15V3" />
			</svg>
			Export CSV
		</a>
	</div>

	<div class="report-filters">
		<div class="field" style="margin-top: 0;">
			<label class="field-label" for="reportStart">From</label>
			<input class="field-input" type="date" id="reportStart" bind:value={reportStart} onchange={applyReportFilters} />
		</div>
		<div class="field" style="margin-top: 0;">
			<label class="field-label" for="reportEnd">To</label>
			<input class="field-input" type="date" id="reportEnd" bind:value={reportEnd} onchange={applyReportFilters} />
		</div>
		{#if data.branches.length > 0}
			<div class="field" style="margin-top: 0;">
				<label class="field-label" for="reportBranch">Branch</label>
				<select class="field-select" id="reportBranch" bind:value={reportBranchId} onchange={applyReportFilters}>
					<option value="">All branches</option>
					{#each data.branches as b}
						<option value={b.id}>{b.name}</option>
					{/each}
				</select>
			</div>
		{/if}
	</div>

	{#if data.reportRows.length === 0}
		<div class="card" style="min-height: 90px; position: relative;">
			<EmptyState message="No attendance records in this range." />
		</div>
	{:else}
		<div class="card">
			<div class="table-wrap">
				<table class="report-table">
					<thead>
						<tr>
							<th>Employee</th>
							<th>Branch</th>
							<th>Date</th>
							<th>Clock In</th>
							<th>Clock Out</th>
							<th class="num">Duration</th>
							<th>Status</th>
						</tr>
					</thead>
					<tbody>
						{#each data.reportRows as record (record.id)}
							<tr>
								<td><a href={`/employees/${record.profile_id}`} class="emp-link">{record.profiles?.full_name}</a></td>
								<td>{record.branches?.name ?? '—'}</td>
								<td>{new Date(record.clock_in).toLocaleDateString()}</td>
								<td>{formatTime(record.clock_in, timeFormat)}</td>
								<td>{record.clock_out ? formatTime(record.clock_out, timeFormat) : 'In progress'}</td>
								<td class="num">{duration(record.clock_in, record.clock_out)}</td>
								<td><span class="badge {record.status === 'normal' ? 'success' : 'danger'}">{record.status.replace('_', ' ')}</span></td>
							</tr>
						{/each}
					</tbody>
				</table>
			</div>
		</div>
	{/if}
{:else}
	<p class="section-label" style="margin-bottom: 8px;">My History</p>
	{#if data.history.length === 0}
		<div class="card" style="min-height: 90px; position: relative;">
			<EmptyState message="No attendance records yet." />
		</div>
	{:else}
		<div style="display: flex; flex-direction: column; gap: 6px;">
			{#each data.history as record (record.id)}
				<div class="card">
					<div class="card-body" style="display: flex; justify-content: space-between; align-items: center; flex-wrap: wrap; gap: 8px;">
						<div>
							<p style="font-size: 13px; font-weight: 500;">{record.profiles?.full_name}</p>
							<p style="font-size: 11px; color: var(--muted);">
								{new Date(record.clock_in).toLocaleDateString()} {formatTime(record.clock_in, timeFormat)} → {record.clock_out ? formatTime(record.clock_out, timeFormat) : 'in progress'}
								· {duration(record.clock_in, record.clock_out)}
							</p>
						</div>
						<span class="badge {record.status === 'normal' ? 'success' : 'danger'}">{record.status.replace('_', ' ')}</span>
					</div>
				</div>
			{/each}
		</div>
	{/if}
{/if}

{#if showScanner}
	<QrScanner onResult={handleQrResult} onClose={() => (showScanner = false)} />
{/if}

<style>
	.kiosk-link-box {
		display: flex;
		align-items: flex-start;
		justify-content: space-between;
		gap: 10px;
		flex-wrap: wrap;
		background: var(--surface-2);
		border: 1px solid var(--border-2);
		border-radius: var(--radius-sm);
		padding: 10px 12px;
		margin-bottom: 10px;
	}

	.kiosk-url {
		font-size: 12px;
		font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
		color: var(--primary-dark);
		word-break: break-all;
	}

	.onsite-grid {
		display: grid;
		grid-template-columns: repeat(auto-fill, minmax(200px, 1fr));
		gap: 10px;
		margin-bottom: 20px;
	}

	.onsite-card {
		border-left: 3px solid var(--success);
	}

	.onsite-name {
		font-size: 13px;
		font-weight: 600;
		text-decoration: none;
		color: inherit;
		display: block;
	}

	.onsite-pulse-dot {
		width: 8px;
		height: 8px;
		border-radius: 50%;
		background: var(--success);
		flex: 0 0 auto;
		margin-top: 3px;
		box-shadow: 0 0 0 0 rgba(26, 158, 78, 0.5);
		animation: onsite-pulse 1.6s infinite;
	}

	@keyframes onsite-pulse {
		0% {
			box-shadow: 0 0 0 0 rgba(26, 158, 78, 0.5);
		}
		100% {
			box-shadow: 0 0 0 4px rgba(26, 158, 78, 0);
		}
	}

	.onsite-since {
		font-size: 11px;
		color: var(--muted);
		margin-top: 4px;
	}

	.report-filters {
		display: flex;
		gap: 12px;
		flex-wrap: wrap;
		margin-bottom: 16px;
	}

	.report-filters .field {
		min-width: 150px;
	}

	.table-wrap {
		overflow-x: auto;
	}

	.report-table {
		width: 100%;
		border-collapse: collapse;
		font-size: 13px;
	}

	.report-table th {
		text-align: left;
		font-size: 11px;
		font-weight: 600;
		color: var(--muted-2);
		text-transform: uppercase;
		letter-spacing: 0.05em;
		padding: 10px 14px;
		border-bottom: 1px solid var(--border-2);
		white-space: nowrap;
	}

	.report-table td {
		padding: 10px 14px;
		border-bottom: 1px solid var(--border-2);
		white-space: nowrap;
	}

	.report-table tbody tr:last-child td {
		border-bottom: none;
	}

	.report-table td.num,
	.report-table th.num {
		text-align: right;
	}

	.emp-link {
		color: inherit;
		text-decoration: none;
		font-weight: 500;
	}

	.emp-link:hover {
		text-decoration: underline;
	}
</style>
