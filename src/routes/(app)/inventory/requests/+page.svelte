<script lang="ts">
	import { enhance } from '$app/forms';
	import EmptyState from '$lib/components/EmptyState.svelte';
	import InventorySubnav from '../InventorySubnav.svelte';
	import type { ActionData, PageData } from './$types';

	let { data, form }: { data: PageData; form: ActionData } = $props();

	const REASON_LABELS: Record<string, string> = { missing: 'Missing', wasted: 'Wasted', other: 'Other' };
	const CUSTOM_ITEM_VALUE = '__custom__';

	let itemSelect = $state('');
	let unit = $state('');

	function handleItemChange() {
		if (itemSelect === CUSTOM_ITEM_VALUE) return;
		const found = data.items.find((i: any) => i.name === itemSelect);
		if (found) unit = found.unit;
	}
</script>

<svelte:head>
	<title>Item Requests - SessionPilot OPS</title>
</svelte:head>

<div class="page-header">
	<div>
		<h1 class="page-title">Inventory & Waste</h1>
		<p class="page-sub">Flag a missing or wasted item for restocking · {data.pendingRequests} pending</p>
	</div>
</div>

<InventorySubnav pendingRequests={data.pendingRequests} showWaste={data.canManage} />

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
					itemSelect = '';
					unit = '';
				};
			}}
		>
			<div style="display: flex; gap: 12px; flex-wrap: wrap;">
				<div class="field" style="flex: 2; min-width: 200px; margin-top: 0;">
					<label class="field-label" for="itemSelect">Item</label>
					<select class="field-select" id="itemSelect" name="itemSelect" bind:value={itemSelect} onchange={handleItemChange} required>
						<option value="" disabled>Select an item</option>
						{#each data.items as item (item.id)}
							<option value={item.name}>{item.name}</option>
						{/each}
						<option value={CUSTOM_ITEM_VALUE}>+ Custom item...</option>
					</select>
				</div>
				<div class="field" style="flex: 1; min-width: 100px; margin-top: 0;">
					<label class="field-label" for="quantity">Quantity</label>
					<input class="field-input" type="number" step="0.01" min="0.01" id="quantity" name="quantity" placeholder="5" required />
				</div>
				<div class="field" style="flex: 1; min-width: 120px; margin-top: 0;">
					<label class="field-label" for="unit">Unit</label>
					<input class="field-input" id="unit" name="unit" placeholder="kg, liter, units..." bind:value={unit} />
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
			{#if itemSelect === CUSTOM_ITEM_VALUE}
				<div class="field">
					<label class="field-label" for="customItemName">Custom item name</label>
					<input class="field-input" id="customItemName" name="customItemName" placeholder="e.g. Fresh basil" required />
				</div>
			{/if}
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
						{#if data.canManageItems && req.status === 'pending'}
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
