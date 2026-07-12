<script lang="ts">
	import { page } from '$app/state';
	import { invalidateAll } from '$app/navigation';
	import { enhance } from '$app/forms';
	import EmptyState from '$lib/components/EmptyState.svelte';
	import { formatTime } from '$lib/time';
	import QrScanner from '$lib/components/QrScanner.svelte';
	import type { ActionData, PageData } from './$types';

	let { data, form }: { data: PageData; form: ActionData } = $props();
	let timeFormat = $derived(data.restaurant?.time_format ?? '24h');
	let showKiosk = $state(false);
	let copiedFor = $state<string | null>(null);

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

<p class="section-label" style="margin-bottom: 8px;">{data.canManage ? 'Timesheet' : 'My History'}</p>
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
						{#if data.canManage}
							<a href={`/employees/${record.profile_id}`} style="font-size: 13px; font-weight: 500; text-decoration: none;">{record.profiles?.full_name}</a>
						{:else}
							<p style="font-size: 13px; font-weight: 500;">{record.profiles?.full_name}</p>
						{/if}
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
</style>
