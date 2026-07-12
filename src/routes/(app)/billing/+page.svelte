<script lang="ts">
	import EmptyState from '$lib/components/EmptyState.svelte';
	import InvoiceRow from '$lib/components/InvoiceRow.svelte';
	import { formatCurrency } from '$lib/currency';
	import type { PageData } from './$types';

	let { data }: { data: PageData } = $props();
</script>

<svelte:head>
	<title>Billing - SessionPilot OPS</title>
</svelte:head>

<div class="page-header">
	<div>
		<h1 class="page-title">Billing</h1>
		<p class="page-sub">Your SessionPilot plan and invoice history.</p>
	</div>
</div>

{#if !data.restaurant}
	<EmptyState message="No billing information yet." />
{:else}
	<div class="stat-row">
		<div class="stat-tile">
			<span class="stat-label">Current plan</span>
			<span class="stat-number">{data.restaurant.plan_price_amount ? formatCurrency(data.restaurant.plan_price_amount, data.restaurant.currency) : '—'}</span>
			<span class="stat-caption">{data.restaurant.plan_price_period ?? 'not set'} · billed {data.restaurant.billing_frequency ?? '—'}</span>
		</div>
		<div class="stat-tile">
			<span class="stat-label">Commitment</span>
			<span class="stat-number">{data.restaurant.commitment_months ? `${data.restaurant.commitment_months}mo` : 'None'}</span>
			<span class="stat-caption">{data.restaurant.commitment_start_date ? `from ${data.restaurant.commitment_start_date}` : 'month-to-month'}</span>
		</div>
		<div class="stat-tile">
			<span class="stat-label">Total received by SessionPilot</span>
			<span class="stat-number">{formatCurrency(data.totalReceived, data.restaurant.currency)}</span>
			<span class="stat-caption">across {data.invoices.filter((i) => i.status === 'paid').length} paid invoice{data.invoices.filter((i) => i.status === 'paid').length === 1 ? '' : 's'}</span>
		</div>
	</div>

	<p class="section-label" style="margin-bottom: 8px;">Contract</p>
	{#if !data.activeContract}
		<div class="card" style="margin-bottom: 20px; min-height: 70px; position: relative;">
			<EmptyState message="No active contract yet." />
		</div>
	{:else}
		<div class="card" style="margin-bottom: 20px;">
			<div class="card-body" style="display: flex; justify-content: space-between; align-items: center; flex-wrap: wrap; gap: 10px;">
				<div>
					<p class="row-title">Version {data.activeContract.version}</p>
					<p class="row-meta">
						{formatCurrency(data.activeContract.annual_fee, data.activeContract.currency)}/year · {data.activeContract.effective_date} → {data.activeContract.term_end_date}
						{#if data.activeContract.employee_limit} · up to {data.activeContract.employee_limit} employees{/if}
					</p>
				</div>
				<div style="display: flex; gap: 6px;">
					<a class="btn btn-ghost" href={`/admin/contracts/${data.activeContract.id}/pdf`} target="_blank">Download PDF</a>
					<a class="btn btn-ghost" href={`/admin/contracts/${data.activeContract.id}/docx`}>Download DOCX</a>
				</div>
			</div>
		</div>
	{/if}

	<p class="section-label" style="margin-bottom: 8px;">Invoices</p>
	{#if data.invoices.length === 0}
		<div class="card" style="min-height: 100px; position: relative;">
			<EmptyState message="No invoices yet." />
		</div>
	{:else}
		<div class="card" style="margin-bottom: 20px;">
			{#each data.invoices as inv (inv.id)}
				<InvoiceRow invoice={inv} />
			{/each}
		</div>
	{/if}

	{#if data.planHistory.length > 0}
		<p class="section-label" style="margin-bottom: 8px;">Plan history</p>
		<div class="card">
			<div class="table-wrap">
				<table class="payroll-table">
					<thead>
						<tr>
							<th>Changed</th>
							<th class="num">Price</th>
							<th>Billed</th>
							<th>Commitment</th>
							<th>Note</th>
						</tr>
					</thead>
					<tbody>
						{#each data.planHistory as h (h.id)}
							<tr>
								<td>{new Date(h.changed_at).toLocaleDateString()}</td>
								<td class="num">{h.plan_price_amount ? formatCurrency(h.plan_price_amount, h.currency ?? data.restaurant.currency) : '—'} / {h.plan_price_period ?? '—'}</td>
								<td>{h.billing_frequency ?? '—'}</td>
								<td>{h.commitment_months ? `${h.commitment_months}mo` : 'month-to-month'}</td>
								<td>{h.note ?? '—'}</td>
							</tr>
						{/each}
					</tbody>
				</table>
			</div>
		</div>
	{/if}
{/if}
