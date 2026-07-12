<script lang="ts">
	import { enhance } from '$app/forms';
	import EmptyState from '$lib/components/EmptyState.svelte';
	import Modal from '$lib/components/Modal.svelte';
	import { currencySymbol, formatCurrency } from '$lib/currency';
	import type { ActionData, PageData } from './$types';

	let { data, form }: { data: PageData; form: ActionData } = $props();
	let currency = $derived(data.restaurant?.currency ?? 'SEK');

	const CATEGORIES = ['ingredient', 'packaging', 'consumable', 'chemical'];
	const REASON_LABELS: Record<string, string> = { missing: 'Missing', wasted: 'Wasted', other: 'Other' };

	let showAddItem = $state(false);
	let showLogWaste = $state(false);

	let pendingRequestCount = $derived(data.requests.filter((r: any) => r.status === 'pending').length);
</script>

<svelte:head>
	<title>Inventory & Waste - SessionPilot OPS</title>
</svelte:head>

<div class="page-header">
	<div>
		<h1 class="page-title">Inventory & Waste</h1>
		{#if data.canManageItems}
			<p class="page-sub">
				Add your items below and set a threshold for each - if stock drops below it, you'll see an alert on your dashboard.
				Team members can flag anything missing or wasted right from this page.
			</p>
		{:else}
			<p class="page-sub">Flag an item that's missing or has run out, and check on requests you've already made.</p>
		{/if}
	</div>
	<div style="display: flex; gap: 8px;">
		{#if data.canManage}
			<button class="btn btn-ghost" onclick={() => (showLogWaste = true)}>+ Log waste</button>
		{/if}
		{#if data.canManageItems}
			<button class="btn btn-primary" onclick={() => (showAddItem = true)}>+ Add inventory item</button>
		{/if}
	</div>
</div>

{#if form?.error}
	<p class="field-error" style="margin-bottom: 14px;">{form.error}</p>
{/if}

<p class="section-label" style="margin-bottom: 8px;">Item Requests · {pendingRequestCount} pending</p>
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
	<div class="card" style="min-height: 90px; position: relative; margin-bottom: 20px;">
		<EmptyState message="No item requests yet." />
	</div>
{:else}
	<div style="display: flex; flex-direction: column; gap: 6px; margin-bottom: 20px;">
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

{#if data.canManage}
	<Modal open={showAddItem} title="New Inventory Item" onClose={() => (showAddItem = false)}>
		<form
			method="POST"
			action="?/createItem"
			use:enhance={() => {
				return async ({ update }) => {
					await update();
					showAddItem = false;
				};
			}}
		>
			<div style="display: flex; gap: 10px;">
				<div class="field" style="flex: 1;">
					<label class="field-label" for="branchId">Branch</label>
					<select class="field-select" id="branchId" name="branchId" required>
						<option value="">Select branch</option>
						{#each data.branches as b}
							<option value={b.id}>{b.name}</option>
						{/each}
					</select>
				</div>
				<div class="field" style="flex: 1;">
					<label class="field-label" for="category">Category</label>
					<select class="field-select" id="category" name="category">
						{#each CATEGORIES as c}
							<option value={c}>{c}</option>
						{/each}
					</select>
				</div>
			</div>
			<div class="field">
				<label class="field-label" for="name">Name</label>
				<input class="field-input" id="name" name="name" required />
			</div>
			<div style="display: flex; gap: 10px;">
				<div class="field" style="flex: 1;">
					<label class="field-label" for="currentStock">Current stock</label>
					<input class="field-input" type="number" step="0.1" id="currentStock" name="currentStock" value="0" />
				</div>
				<div class="field" style="flex: 1;">
					<label class="field-label" for="minStock">Threshold (min stock)</label>
					<input class="field-input" type="number" step="0.1" id="minStock" name="minStock" value="0" />
				</div>
				<div class="field" style="flex: 1;">
					<label class="field-label" for="unit">Unit</label>
					<input class="field-input" id="unit" name="unit" placeholder="kg, pcs..." />
				</div>
			</div>
			<div style="display: flex; gap: 10px;">
				<div class="field" style="flex: 1;">
					<label class="field-label" for="supplier">Supplier</label>
					<input class="field-input" id="supplier" name="supplier" />
				</div>
				<div class="field" style="flex: 1;">
					<label class="field-label" for="expiryDate">Expiry date</label>
					<input class="field-input" type="date" id="expiryDate" name="expiryDate" />
				</div>
			</div>
			<button class="btn btn-primary" style="margin-top: 10px;" type="submit">Add item</button>
		</form>
	</Modal>

	<p class="section-label" style="margin-bottom: 8px;">Stock</p>
	{#if data.items.length === 0}
		<div class="card" style="min-height: 90px; position: relative; margin-bottom: 20px;">
			<EmptyState
				message={data.canManageItems
					? "No inventory items yet. Add your first item and set a threshold - you'll get an alert on the dashboard when stock drops below it."
					: 'No inventory items yet.'}
			/>
		</div>
	{:else}
		<div style="display: flex; flex-direction: column; gap: 6px; margin-bottom: 20px;">
			{#each data.items as item (item.id)}
				<div class="card">
					<div class="card-body" style="display: flex; justify-content: space-between; align-items: center; flex-wrap: wrap; gap: 8px;">
						<div>
							<p style="font-size: 13px; font-weight: 500;">{item.name}</p>
							<p style="font-size: 11px; color: var(--muted);">
								{item.category} · {item.current_stock} {item.unit}
								{#if item.expiry_date} · expires {item.expiry_date}{/if}
							</p>
						</div>
						<div style="display: flex; align-items: center; gap: 8px; flex-wrap: wrap;">
							{#if item.current_stock <= item.min_stock}
								<span class="badge {item.current_stock === 0 ? 'danger' : 'muted'}">{item.current_stock === 0 ? 'Out of stock' : 'Low stock'}</span>
							{/if}
							{#if data.canManageItems}
								<form method="POST" action="?/updateThreshold" use:enhance style="display: flex; gap: 4px; align-items: center;">
									<input type="hidden" name="itemId" value={item.id} />
									<label class="field-label" style="margin: 0; font-size: 11px;" for={`threshold-${item.id}`}>Threshold</label>
									<input class="field-input" style="width: 64px;" type="number" step="0.1" min="0" id={`threshold-${item.id}`} name="minStock" value={item.min_stock} />
									<button class="btn btn-ghost" type="submit" style="padding: 4px 8px; font-size: 11px;">Save</button>
								</form>
							{:else}
								<span style="font-size: 11px; color: var(--muted);">min {item.min_stock}</span>
							{/if}
							<form method="POST" action="?/adjustStock" use:enhance style="display: flex; gap: 4px; align-items: center;">
								<input type="hidden" name="itemId" value={item.id} />
								<input class="field-input" style="width: 70px;" type="number" step="0.1" name="quantity" placeholder="qty" required />
								<select class="field-select" name="type">
									<option value="purchase">Purchase</option>
									<option value="use">Use</option>
									<option value="waste">Waste</option>
									<option value="adjust">Adjust</option>
								</select>
								<button class="btn btn-ghost" type="submit">Apply</button>
							</form>
						</div>
					</div>
				</div>
			{/each}
		</div>
	{/if}

	<Modal open={showLogWaste} title="Log Waste" onClose={() => (showLogWaste = false)}>
		<form
			method="POST"
			action="?/logWaste"
			enctype="multipart/form-data"
			use:enhance={() => {
				return async ({ update }) => {
					await update();
					showLogWaste = false;
				};
			}}
		>
			<div style="display: flex; gap: 10px;">
				<div class="field" style="flex: 1;">
					<label class="field-label" for="wasteBranchId">Branch</label>
					<select class="field-select" id="wasteBranchId" name="branchId" required>
						<option value="">Select branch</option>
						{#each data.branches as b}
							<option value={b.id}>{b.name}</option>
						{/each}
					</select>
				</div>
				<div class="field" style="flex: 1;">
					<label class="field-label" for="wasteItemId">Item (optional)</label>
					<select class="field-select" id="wasteItemId" name="itemId">
						<option value="">General</option>
						{#each data.items as item}
							<option value={item.id}>{item.name}</option>
						{/each}
					</select>
				</div>
			</div>
			<div class="field">
				<label class="field-label" for="reason">Reason</label>
				<input class="field-input" id="reason" name="reason" placeholder="e.g. Spoiled, overproduction" required />
			</div>
			<div style="display: flex; gap: 10px;">
				<div class="field" style="flex: 1;">
					<label class="field-label" for="weightKg">Weight (kg)</label>
					<input class="field-input" type="number" step="0.1" id="weightKg" name="weightKg" />
				</div>
				<div class="field" style="flex: 1;">
					<label class="field-label" for="cost">Cost ({currencySymbol(currency)})</label>
					<input class="field-input" type="number" step="0.01" id="cost" name="cost" />
				</div>
			</div>
			<div class="field">
				<label class="field-label" for="photo">Photo</label>
				<input type="file" id="photo" name="photo" accept="image/*" />
			</div>
			<button class="btn btn-primary" style="margin-top: 10px;" type="submit">Log waste</button>
		</form>
	</Modal>

	<p class="section-label" style="margin-bottom: 8px;">Recent Waste</p>
	{#if data.wasteLogs.length === 0}
		<div class="card" style="min-height: 90px; position: relative;">
			<EmptyState message="No waste logged yet." />
		</div>
	{:else}
		<div style="display: flex; flex-direction: column; gap: 6px;">
			{#each data.wasteLogs as w (w.id)}
				<div class="card">
					<div class="card-body">
						<p style="font-size: 13px; font-weight: 500;">{w.reason} {#if w.inventory_items}· {w.inventory_items.name}{/if}</p>
						<p style="font-size: 11px; color: var(--muted);">
							{w.weight_kg}kg{#if w.cost} · {formatCurrency(w.cost, currency)}{/if} ·
							<a href={`/employees/${w.employee_id}`} style="color: inherit;">{w.profiles?.full_name}</a> · {new Date(w.created_at).toLocaleString()}
						</p>
					</div>
				</div>
			{/each}
		</div>
	{/if}
{/if}
