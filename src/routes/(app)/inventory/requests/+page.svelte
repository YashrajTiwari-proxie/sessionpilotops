<script lang="ts">
	import { enhance } from '$app/forms';
	import EmptyState from '$lib/components/EmptyState.svelte';
	import type { ActionData, PageData } from './$types';

	let { data, form }: { data: PageData; form: ActionData } = $props();

	const REASON_LABELS: Record<string, string> = {
		missing: 'Missing',
		wasted: 'Wasted',
		other: 'Other'
	};

	let pendingCount = $derived(data.requests.filter((r) => r.status === 'pending').length);
</script>

<svelte:head>
	<title>Item Requests - SessionPilot OPS</title>
</svelte:head>

<div class="page-header">
	<div>
		<h1 class="page-title">Item Requests</h1>
		<p class="page-sub">Flag a missing or wasted item for restocking · {pendingCount} pending</p>
	</div>
</div>

{#if form?.error}
	<p class="field-error" style="margin-bottom: 14px;">{form.error}</p>
{/if}

<div class="card" style="margin-bottom: 20px;">
	<div class="card-header"><span class="card-title">Request an item</span></div>
	<div class="card-body">
		<form
			method="POST"
			action="?/createRequest"
			use:enhance={() => {
				return async ({ update }) => {
					await update();
				};
			}}
		>
			<div style="display: flex; gap: 12px; flex-wrap: wrap;">
				<div class="field" style="flex: 2; min-width: 180px; margin-top: 0;">
					<label class="field-label" for="itemName">Item</label>
					<input class="field-input" id="itemName" name="itemName" placeholder="e.g. Tomatoes" required />
				</div>
				<div class="field" style="flex: 1; min-width: 100px; margin-top: 0;">
					<label class="field-label" for="quantity">Quantity</label>
					<input class="field-input" type="number" step="0.01" min="0.01" id="quantity" name="quantity" placeholder="5" required />
				</div>
				<div class="field" style="flex: 1; min-width: 120px; margin-top: 0;">
					<label class="field-label" for="unit">Unit</label>
					<input class="field-input" id="unit" name="unit" placeholder="kg, liter, units..." />
				</div>
				<div class="field" style="flex: 1; min-width: 130px; margin-top: 0;">
					<label class="field-label" for="reason">Reason</label>
					<select class="field-select" id="reason" name="reason">
						<option value="missing">Missing</option>
						<option value="wasted">Wasted</option>
						<option value="other">Other</option>
					</select>
				</div>
			</div>
			<div class="field">
				<label class="field-label" for="note">Note (optional)</label>
				<input class="field-input" id="note" name="note" placeholder="Any extra detail for your manager" />
			</div>
			<button class="btn btn-primary" style="margin-top: 12px;" type="submit">Submit request</button>
		</form>
	</div>
</div>

{#if data.requests.length === 0}
	<div class="card" style="min-height: 120px; position: relative;">
		<EmptyState message="No item requests yet." />
	</div>
{:else}
	<div style="display: flex; flex-direction: column; gap: 10px;">
		{#each data.requests as req (req.id)}
			<div class="card">
				<div class="card-body">
					<div style="display: flex; justify-content: space-between; gap: 10px; flex-wrap: wrap; align-items: center;">
						<div style="min-width: 0; flex: 1;">
							<div style="display: flex; align-items: center; gap: 6px; flex-wrap: wrap;">
								<span class="row-title">{req.item_name}</span>
								<span class="badge muted">{req.quantity} {req.unit}</span>
								<span class="badge {req.reason === 'wasted' ? 'danger' : 'muted'}">{REASON_LABELS[req.reason] ?? req.reason}</span>
								<span class="badge {req.status === 'completed' ? 'success' : 'danger'}">{req.status === 'completed' ? 'Completed' : 'Pending'}</span>
							</div>
							{#if req.note}
								<p style="font-size: 13px; color: var(--text-2); margin-top: 8px;">{req.note}</p>
							{/if}
							<p class="row-meta" style="margin-top: 8px;">
								Requested by {req.requester?.full_name ?? 'Employee'} · {new Date(req.requested_at).toLocaleString()}
								{#if req.status === 'completed' && req.completed_at}
									· completed by {req.completer?.full_name ?? 'Manager'} on {new Date(req.completed_at).toLocaleString()}
								{/if}
							</p>
						</div>
						{#if data.canManage && req.status === 'pending'}
							<form method="POST" action="?/markCompleted" use:enhance>
								<input type="hidden" name="id" value={req.id} />
								<button class="btn btn-ghost" type="submit">Mark completed</button>
							</form>
						{/if}
					</div>
				</div>
			</div>
		{/each}
	</div>
{/if}
