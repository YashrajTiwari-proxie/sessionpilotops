<script lang="ts">
	import { goto } from '$app/navigation';
	import EmptyState from '$lib/components/EmptyState.svelte';
	import { formatCurrency } from '$lib/currency';
	import { formatTime } from '$lib/time';
	import type { PageData } from './$types';

	let { data }: { data: PageData } = $props();
	let currency = $derived(data.restaurant?.currency ?? 'SEK');
	let timeFormat = $derived(data.restaurant?.time_format ?? '24h');

	const PERIODS: { value: string; label: string }[] = [
		{ value: 'this_week', label: 'This week' },
		{ value: 'last_week', label: 'Last week' },
		{ value: 'this_month', label: 'This month' },
		{ value: 'last_month', label: 'Last month' }
	];

	function setFilter(period: string, branch: string) {
		const params = new URLSearchParams();
		params.set('period', period);
		if (branch) params.set('branch', branch);
		goto(`/payroll?${params}`, { keepFocus: true, noScroll: true });
	}

	function hours(minutes: number) {
		const h = Math.floor(minutes / 60);
		const m = minutes % 60;
		return `${h}h ${String(m).padStart(2, '0')}m`;
	}

	let rangeLabel = $derived(
		`${new Date(data.rangeStart).toLocaleDateString()} – ${new Date(new Date(data.rangeEnd).getTime() - 1).toLocaleDateString()}`
	);

	let exportHref = $derived(
		`/payroll/export?period=${data.period}${data.branchId ? `&branch=${data.branchId}` : ''}`
	);
</script>

<svelte:head>
	<title>Payroll & Hours - SessionPilot OPS</title>
</svelte:head>

<div class="page-header">
	<div>
		<h1 class="page-title">Payroll & Hours</h1>
		<p class="page-sub">
			{data.canManage ? 'Worked hours, overtime and estimated labour cost.' : 'Your worked hours and estimated earnings.'}
			· {rangeLabel}
		</p>
	</div>
	{#if data.canManage}
		<a class="btn btn-ghost" href={exportHref}>
			<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
				<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4M7 10l5 5 5-5M12 15V3" />
			</svg>
			Export CSV
		</a>
	{/if}
</div>

<div class="filters">
	<div class="field" style="margin-top: 0;">
		<label class="field-label" for="period">Period</label>
		<select
			class="field-select"
			id="period"
			value={data.period}
			onchange={(e) => setFilter(e.currentTarget.value, data.branchId)}
		>
			{#each PERIODS as p}
				<option value={p.value}>{p.label}</option>
			{/each}
		</select>
	</div>
	{#if data.canManage && data.branches.length > 1}
		<div class="field" style="margin-top: 0;">
			<label class="field-label" for="branch">Branch</label>
			<select
				class="field-select"
				id="branch"
				value={data.branchId}
				onchange={(e) => setFilter(data.period, e.currentTarget.value)}
			>
				<option value="">All branches</option>
				{#each data.branches as branch}
					<option value={branch.id}>{branch.name}</option>
				{/each}
			</select>
		</div>
	{/if}
</div>

{#if data.canManage}
	<div class="stat-row">
		<div class="stat-tile">
			<span class="stat-label">Total hours</span>
			<span class="stat-number">{(data.totals.minutes / 60).toFixed(1)}</span>
			<span class="stat-caption">across {data.rows.length} employee{data.rows.length === 1 ? '' : 's'}</span>
		</div>
		<div class="stat-tile">
			<span class="stat-label">Overtime</span>
			<span class="stat-number" class:alert={data.totals.overtimeMinutes > 0}>{(data.totals.overtimeMinutes / 60).toFixed(1)}</span>
			<span class="stat-caption">hours beyond 8h/day</span>
		</div>
		<div class="stat-tile">
			<span class="stat-label">Est. labour cost</span>
			<span class="stat-number">{formatCurrency(data.totals.pay, currency)}</span>
			<span class="stat-caption">employees with a rate set</span>
		</div>
		<div class="stat-tile">
			<span class="stat-label">On shift now</span>
			<span class="stat-number">{data.totals.onShiftNow}</span>
			<span class="stat-caption">currently clocked in</span>
		</div>
	</div>

	{#if data.rows.length === 0}
		<div class="card" style="min-height: 110px; position: relative;">
			<EmptyState message="No worked hours in this period yet." />
		</div>
	{:else}
		<div class="card">
			<div class="table-wrap">
				<table class="payroll-table">
					<thead>
						<tr>
							<th>Employee</th>
							<th>Branch</th>
							<th class="num">Days</th>
							<th class="num">Hours</th>
							<th class="num">Overtime</th>
							<th class="num">Late</th>
							<th class="num">Rate</th>
							<th class="num">Est. pay</th>
						</tr>
					</thead>
					<tbody>
						{#each data.rows as row (row.profileId)}
							<tr>
								<td>
									<a href={`/employees/${row.profileId}`} class="emp-link">{row.name}</a>
									{#if row.onShiftNow}<span class="badge success" style="margin-left: 6px;">on shift</span>{/if}
									{#if row.employeeCode}<span class="row-meta" style="display: block;">{row.employeeCode}</span>{/if}
								</td>
								<td>{row.branchName}</td>
								<td class="num">{row.days}</td>
								<td class="num">{hours(row.minutes)}</td>
								<td class="num" class:warn={row.overtimeMinutes > 0}>{row.overtimeMinutes > 0 ? hours(row.overtimeMinutes) : '—'}</td>
								<td class="num" class:warn={row.lateCount > 0}>{row.lateCount || '—'}</td>
								<td class="num">{row.hourlyRate ? `${formatCurrency(row.hourlyRate, currency)}/h` : '—'}</td>
								<td class="num pay">{formatCurrency(row.pay, currency)}</td>
							</tr>
						{/each}
					</tbody>
				</table>
			</div>
		</div>
		<p class="field-hint" style="margin-top: 8px;">
			Estimated pay = worked hours × hourly rate. Set rates on each employee's profile. Open shifts count up to now.
		</p>
	{/if}
{:else}
	{@const me = data.rows[0]}
	<div class="stat-row">
		<div class="stat-tile">
			<span class="stat-label">Hours worked</span>
			<span class="stat-number">{me ? (me.minutes / 60).toFixed(1) : '0.0'}</span>
			<span class="stat-caption">{me?.days ?? 0} day{me?.days === 1 ? '' : 's'} worked</span>
		</div>
		<div class="stat-tile">
			<span class="stat-label">Overtime</span>
			<span class="stat-number">{me ? (me.overtimeMinutes / 60).toFixed(1) : '0.0'}</span>
			<span class="stat-caption">hours beyond 8h/day</span>
		</div>
		<div class="stat-tile">
			<span class="stat-label">Hourly rate</span>
			<span class="stat-number">{data.myRate ? formatCurrency(data.myRate, currency) : '—'}</span>
			<span class="stat-caption">{data.myRate === null ? 'not set yet' : 'per hour'}</span>
		</div>
		<div class="stat-tile">
			<span class="stat-label">Est. earnings</span>
			<span class="stat-number">{formatCurrency(me?.pay ?? null, currency)}</span>
			<span class="stat-caption">this period, before tax</span>
		</div>
	</div>

	<p class="section-label" style="margin-bottom: 8px;">Shifts in this period</p>
	{#if data.entries.length === 0}
		<div class="card" style="min-height: 110px; position: relative;">
			<EmptyState message="No shifts recorded in this period." />
		</div>
	{:else}
		<div class="card">
			{#each data.entries as entry, i (i)}
				<div class="list-row">
					<div>
						<p class="row-title">{new Date(entry.clockIn).toLocaleDateString(undefined, { weekday: 'short', month: 'short', day: 'numeric' })}</p>
						<p class="row-meta">
							{formatTime(entry.clockIn, timeFormat)}
							→ {entry.clockOut ? formatTime(entry.clockOut, timeFormat) : 'now'}
							· {entry.branchName}
						</p>
					</div>
					<div style="display: flex; align-items: center; gap: 8px;">
						{#if entry.status === 'late'}<span class="badge danger">late</span>{/if}
						{#if !entry.clockOut}<span class="badge success">on shift</span>{/if}
						<span class="stat-value">{hours(entry.minutes)}</span>
					</div>
				</div>
			{/each}
		</div>
	{/if}
{/if}

<style>
	.filters {
		display: flex;
		gap: 12px;
		flex-wrap: wrap;
		margin-bottom: 20px;
	}

	.filters .field {
		min-width: 160px;
	}

	.table-wrap {
		overflow-x: auto;
	}

	.payroll-table {
		width: 100%;
		border-collapse: collapse;
		font-size: 13px;
	}

	.payroll-table th {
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

	.payroll-table td {
		padding: 10px 14px;
		border-bottom: 1px solid var(--border-2);
		white-space: nowrap;
	}

	.payroll-table tbody tr:last-child td {
		border-bottom: none;
	}

	.payroll-table .num {
		text-align: right;
		font-variant-numeric: tabular-nums;
	}

	.payroll-table .warn {
		color: var(--danger);
		font-weight: 600;
	}

	.payroll-table .pay {
		font-weight: 700;
		color: var(--primary-dark);
	}

	.emp-link {
		font-weight: 500;
		text-decoration: none;
	}

	.emp-link:hover {
		color: var(--primary-dark);
		text-decoration: underline;
	}
</style>
