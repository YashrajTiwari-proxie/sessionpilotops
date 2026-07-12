<script lang="ts">
	import { enhance } from '$app/forms';
	import { formatCurrency } from '$lib/currency';
	import type { Invoice } from '$lib/types';

	let {
		invoice,
		restaurantName = null,
		restaurantHref = null,
		allowMarkPaid = false
	}: {
		invoice: Invoice;
		restaurantName?: string | null;
		restaurantHref?: string | null;
		allowMarkPaid?: boolean;
	} = $props();

	const STATUS_LABEL: Record<string, string> = { unpaid: 'Unpaid', paid: 'Paid', void: 'Void' };
	const STATUS_CLASS: Record<string, string> = { unpaid: 'danger', paid: 'success', void: 'muted' };
</script>

<div class="invoice-row">
	<div class="invoice-row-main">
		<div class="invoice-row-heading">
			<span class="invoice-number">{invoice.invoice_number}</span>
			<span class="badge {STATUS_CLASS[invoice.status]}">{STATUS_LABEL[invoice.status]}</span>
		</div>
		{#if restaurantName}
			<p class="row-meta">
				{#if restaurantHref}<a href={restaurantHref} class="restaurant-link">{restaurantName}</a>{:else}{restaurantName}{/if}
			</p>
		{/if}
		<p class="row-meta">{invoice.period_start} → {invoice.period_end}</p>
	</div>

	<div class="invoice-row-figures">
		<div class="invoice-figure">
			<span class="figure-label">Amount</span>
			<span class="figure-value">{formatCurrency(invoice.amount, invoice.currency)}</span>
		</div>
		<div class="invoice-figure">
			<span class="figure-label">Issued</span>
			<span class="figure-value">{invoice.issue_date}</span>
		</div>
		<div class="invoice-figure">
			<span class="figure-label">Due</span>
			<span class="figure-value">{invoice.due_date ?? '—'}</span>
		</div>
	</div>

	<div class="invoice-row-actions">
		<a class="btn btn-ghost" href={`/admin/invoices/${invoice.id}/pdf`} target="_blank">PDF</a>
		{#if allowMarkPaid && invoice.status === 'unpaid'}
			<form method="POST" action="?/markPaid" use:enhance>
				<input type="hidden" name="invoiceId" value={invoice.id} />
				<button class="btn btn-primary" type="submit">Mark paid</button>
			</form>
		{/if}
	</div>
</div>

<style>
	.invoice-row {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: 16px;
		padding: 14px;
		border-bottom: 1px solid var(--border-2);
	}

	.invoice-row:last-child {
		border-bottom: none;
	}

	.invoice-row-main {
		flex: 1 1 200px;
		min-width: 0;
	}

	.invoice-row-heading {
		display: flex;
		align-items: center;
		gap: 8px;
		flex-wrap: wrap;
	}

	.invoice-number {
		font-size: 13px;
		font-weight: 600;
		font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
	}

	.restaurant-link {
		color: var(--primary-dark);
		text-decoration: none;
	}

	.restaurant-link:hover {
		text-decoration: underline;
	}

	.invoice-row-figures {
		display: flex;
		gap: 20px;
		flex-wrap: wrap;
		flex: 1 1 220px;
	}

	.invoice-figure {
		display: flex;
		flex-direction: column;
		gap: 1px;
		min-width: 64px;
	}

	.figure-label {
		font-size: 10px;
		font-weight: 600;
		color: var(--muted-2);
		text-transform: uppercase;
		letter-spacing: 0.05em;
	}

	.figure-value {
		font-size: 13px;
		font-weight: 500;
		font-variant-numeric: tabular-nums;
	}

	.invoice-row-actions {
		display: flex;
		gap: 8px;
		flex: 0 0 auto;
		margin-left: auto;
	}

	@media (max-width: 640px) {
		.invoice-row {
			flex-direction: column;
			align-items: stretch;
		}

		.invoice-row-main,
		.invoice-row-figures {
			flex: none;
		}

		.invoice-row-figures {
			justify-content: space-between;
			gap: 10px;
		}

		.invoice-row-actions {
			margin-left: 0;
		}

		.invoice-row-actions .btn,
		.invoice-row-actions form {
			flex: 1;
		}

		.invoice-row-actions .btn {
			width: 100%;
		}

		.invoice-row-actions form :global(button) {
			width: 100%;
		}
	}
</style>
