<script lang="ts">
	import EmptyState from '$lib/components/EmptyState.svelte';
	import InvoiceRow from '$lib/components/InvoiceRow.svelte';
	import { formatCurrency } from '$lib/currency';
	import type { Currency } from '$lib/types';
	import type { PageData } from './$types';

	let { data }: { data: PageData } = $props();

	const STATUS_LABEL: Record<string, string> = { unpaid: 'Unpaid', paid: 'Paid', void: 'Void' };
	const FILTERS = [
		{ value: '', label: 'All' },
		{ value: 'unpaid', label: 'Unpaid' },
		{ value: 'paid', label: 'Paid' },
		{ value: 'void', label: 'Void' }
	];

	let totalsByCurrency = $derived(
		data.invoices.reduce((acc: Partial<Record<Currency, number>>, inv) => {
			const currency = inv.currency as Currency;
			acc[currency] = (acc[currency] ?? 0) + Number(inv.amount);
			return acc;
		}, {})
	);
</script>

<svelte:head>
	<title>Invoices - SessionPilot Admin</title>
</svelte:head>

<div class="page-header">
	<div>
		<h1 class="page-title">Invoices</h1>
		<p class="page-sub">Every invoice issued across all restaurants.</p>
	</div>
</div>

<div class="stat-row" style="grid-template-columns: repeat(2, 1fr); margin-bottom: 16px;">
	<div class="stat-tile">
		<div class="stat-top">
			<span class="stat-label">Showing</span>
			<span class="stat-icon">
				<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M6 2h12v20l-3-2-3 2-3-2-3 2V2z" /><path d="M9 7h6M9 11h6" /></svg>
			</span>
		</div>
		<span class="stat-number">{data.invoices.length}</span>
		<span class="stat-caption">invoice{data.invoices.length === 1 ? '' : 's'}{data.statusFilter ? ` · ${STATUS_LABEL[data.statusFilter]}` : ''}</span>
	</div>
	<div class="stat-tile">
		<div class="stat-top">
			<span class="stat-label">Total amount</span>
			<span class="stat-icon">
				<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 1v22M17 5H9.5a3.5 3.5 0 0 0 0 7h5a3.5 3.5 0 0 1 0 7H6" /></svg>
			</span>
		</div>
		<span class="stat-number">
			{#if Object.keys(totalsByCurrency).length === 0}—{/if}
			{#each Object.entries(totalsByCurrency) as [currency, amount], i}
				{i > 0 ? ' · ' : ''}{formatCurrency(amount, currency as Currency)}
			{/each}
		</span>
		<span class="stat-caption">across shown invoices</span>
	</div>
</div>

<div class="filters">
	{#each FILTERS as f}
		<a class="btn {data.statusFilter === f.value ? 'btn-primary' : 'btn-ghost'}" href={f.value ? `/admin/invoices?status=${f.value}` : '/admin/invoices'}>
			{f.label}
		</a>
	{/each}
</div>

{#if data.invoices.length === 0}
	<div class="card" style="min-height: 100px; position: relative;">
		<EmptyState message="No invoices yet." />
	</div>
{:else}
	<div class="card">
		{#each data.invoices as inv (inv.id)}
			<InvoiceRow invoice={inv} restaurantName={inv.restaurants?.name ?? 'Unknown restaurant'} restaurantHref={`/admin/restaurants/${inv.restaurant_id}`} allowMarkPaid />
		{/each}
	</div>
{/if}

<style>
	.filters {
		display: flex;
		gap: 8px;
		margin-bottom: 16px;
	}
</style>
