<script lang="ts">
	import { enhance } from '$app/forms';
	import EmptyState from '$lib/components/EmptyState.svelte';
	import Modal from '$lib/components/Modal.svelte';
	import InventorySubnav from './InventorySubnav.svelte';
	import type { ActionData, PageData } from './$types';

	let { data, form }: { data: PageData; form: ActionData } = $props();

	const CATEGORIES = ['ingredient', 'packaging', 'consumable', 'chemical'];
	let showAddItem = $state(false);
	let editingThreshold = $state<string | null>(null);

	let lowStockItems = $derived(data.items.filter((i: any) => i.current_stock <= i.min_stock));
</script>

<svelte:head>
	<title>Inventory - SessionPilot OPS</title>
</svelte:head>

<div class="page-header">
	<div>
		<h1 class="page-title">Inventory & Waste</h1>
		{#if data.canManageItems}
			<p class="page-sub">
				Add your items below and set a threshold for each - once stock drops to or below it, it's flagged here and on your
				dashboard. Team members can request anything missing or wasted from the Requests tab.
			</p>
		{:else}
			<p class="page-sub">See what's in stock, or head to the Requests tab to flag something missing or wasted.</p>
		{/if}
	</div>
	{#if data.canManageItems}
		<button class="btn btn-primary" onclick={() => (showAddItem = true)}>+ Add inventory item</button>
	{/if}
</div>

<InventorySubnav pendingRequests={data.pendingRequests} showWaste={data.canManage} />

{#if form?.error}
	<p class="field-error" style="margin-bottom: 14px;">{form.error}</p>
{/if}

<div class="stat-row" style="margin-bottom: 20px;">
	<div class="stat-tile">
		<span class="stat-label">Total Items</span>
		<span class="stat-number">{data.items.length}</span>
	</div>
	<div class="stat-tile">
		<span class="stat-label">Low Stock</span>
		<span class="stat-number" class:alert={data.lowStockCount > 0}>{data.lowStockCount}</span>
		<span class="stat-caption">at or below threshold</span>
	</div>
	<div class="stat-tile">
		<span class="stat-label">Out of Stock</span>
		<span class="stat-number" class:alert={data.outOfStockCount > 0}>{data.outOfStockCount}</span>
	</div>
</div>

{#if data.canManageItems}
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
					<input class="field-input" type="number" step="1" min="0" id="currentStock" name="currentStock" value="0" />
				</div>
				<div class="field" style="flex: 1;">
					<label class="field-label" for="minStock">Threshold (min stock)</label>
					<input class="field-input" type="number" step="1" min="0" id="minStock" name="minStock" value="0" />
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
{/if}

{#if data.items.length === 0}
	<div class="card" style="min-height: 90px; position: relative;">
		<EmptyState
			message={data.canManageItems
				? "No inventory items yet. Add your first item and set a threshold - you'll get an alert here and on the dashboard when stock drops below it."
				: 'No inventory items yet.'}
		/>
	</div>
{:else}
	{#if lowStockItems.length > 0}
		<p class="section-label" style="margin-bottom: 8px;">Needs Attention</p>
		<div class="card" style="margin-bottom: 20px;">
			<div class="table-wrap">
				<table class="stock-table">
					<thead>
						<tr>
							<th>Item</th>
							<th>Stock</th>
							<th>Threshold</th>
							<th></th>
						</tr>
					</thead>
					<tbody>
						{#each lowStockItems as item (item.id)}
							<tr>
								<td>{item.name}</td>
								<td class="num">
									<div class="qty-stepper">
										{#if data.canManage}
											<form method="POST" action="?/adjustStock" use:enhance>
												<input type="hidden" name="itemId" value={item.id} />
												<input type="hidden" name="type" value="adjust" />
												<input type="hidden" name="quantity" value="1" />
												<button class="stepper-btn" type="submit" disabled={item.current_stock === 0} aria-label="Decrease stock by 1">−</button>
											</form>
										{/if}
										<span class="badge {item.current_stock === 0 ? 'danger' : 'muted'}">
											{item.current_stock} {item.unit}
										</span>
										{#if data.canManage}
											<form method="POST" action="?/adjustStock" use:enhance>
												<input type="hidden" name="itemId" value={item.id} />
												<input type="hidden" name="type" value="purchase" />
												<input type="hidden" name="quantity" value="1" />
												<button class="stepper-btn" type="submit" aria-label="Increase stock by 1">+</button>
											</form>
										{/if}
									</div>
								</td>
								<td class="num">{item.min_stock} {item.unit}</td>
								<td class="num">
									{#if data.canManage}
										<form method="POST" action="?/adjustStock" use:enhance style="display: inline-flex; gap: 4px; align-items: center;">
											<input type="hidden" name="itemId" value={item.id} />
											<input type="hidden" name="type" value="purchase" />
											<input class="field-input" style="width: 60px;" type="number" step="1" min="1" name="quantity" placeholder="qty" required />
											<button class="btn btn-ghost" type="submit">Restock</button>
										</form>
									{/if}
								</td>
							</tr>
						{/each}
					</tbody>
				</table>
			</div>
		</div>
	{/if}

	<p class="section-label" style="margin-bottom: 8px;">All Items</p>
	<div class="card">
		<div class="table-wrap">
			<table class="stock-table">
				<thead>
					<tr>
						<th>Item</th>
						<th>Category</th>
						<th>Stock</th>
						<th>Threshold</th>
						{#if data.canManage}<th>Adjust</th>{/if}
					</tr>
				</thead>
				<tbody>
					{#each data.items as item (item.id)}
						<tr>
							<td>
								{item.name}
								{#if item.expiry_date}<span class="row-meta" style="display: block;">expires {item.expiry_date}</span>{/if}
							</td>
							<td>{item.category}</td>
							<td class="num">
								<span class="badge {item.current_stock === 0 ? 'danger' : item.current_stock <= item.min_stock ? 'muted' : 'success'}">
									{item.current_stock} {item.unit}
								</span>
							</td>
							<td class="num">
								{#if editingThreshold === item.id}
									<form
										method="POST"
										action="?/updateThreshold"
										use:enhance={() => {
											return async ({ update }) => {
												await update();
												editingThreshold = null;
											};
										}}
										style="display: inline-flex; gap: 4px; align-items: center;"
									>
										<input type="hidden" name="itemId" value={item.id} />
										<input class="field-input" style="width: 64px;" type="number" step="1" min="0" name="minStock" value={item.min_stock} required />
										<button class="btn btn-primary" type="submit" style="padding: 4px 8px; font-size: 11px;">Save</button>
										<button class="btn btn-ghost" type="button" style="padding: 4px 8px; font-size: 11px;" onclick={() => (editingThreshold = null)}>Cancel</button>
									</form>
								{:else}
									{item.min_stock} {item.unit}
									{#if data.canManageItems}
										<button class="icon-btn" title="Edit threshold" onclick={() => (editingThreshold = item.id)}>
											<svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
												<path d="M12 20h9" /><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4L16.5 3.5z" />
											</svg>
										</button>
									{/if}
								{/if}
							</td>
							{#if data.canManage}
								<td class="num">
									<form method="POST" action="?/adjustStock" use:enhance style="display: inline-flex; gap: 4px; align-items: center;">
										<input type="hidden" name="itemId" value={item.id} />
										<input class="field-input" style="width: 56px;" type="number" step="1" min="1" name="quantity" placeholder="qty" required />
										<select class="field-select" name="type" style="width: auto;">
											<option value="purchase">Purchase</option>
											<option value="use">Use</option>
											<option value="waste">Waste</option>
											<option value="adjust">Adjust</option>
										</select>
										<button class="btn btn-ghost" type="submit">Apply</button>
									</form>
								</td>
							{/if}
						</tr>
					{/each}
				</tbody>
			</table>
		</div>
	</div>
{/if}

<style>
	.table-wrap {
		overflow-x: auto;
	}

	.stock-table {
		width: 100%;
		border-collapse: collapse;
		font-size: 13px;
	}

	.stock-table th {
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

	.stock-table td {
		padding: 10px 14px;
		border-bottom: 1px solid var(--border-2);
		vertical-align: middle;
	}

	.stock-table tbody tr:last-child td {
		border-bottom: none;
	}

	.stock-table td.num {
		white-space: nowrap;
	}

	.icon-btn {
		display: inline-flex;
		align-items: center;
		justify-content: center;
		width: 22px;
		height: 22px;
		margin-left: 6px;
		background: none;
		border: none;
		border-radius: var(--radius-sm);
		color: var(--muted);
		cursor: pointer;
	}

	.icon-btn:hover {
		color: var(--text);
		background: var(--surface-2);
	}

	.qty-stepper {
		display: inline-flex;
		align-items: center;
		gap: 6px;
	}

	.stepper-btn {
		display: inline-flex;
		align-items: center;
		justify-content: center;
		width: 22px;
		height: 22px;
		border: 1px solid var(--border);
		border-radius: var(--radius-sm);
		background: var(--surface-2);
		color: var(--text);
		font-size: 14px;
		line-height: 1;
		cursor: pointer;
	}

	.stepper-btn:hover {
		background: var(--primary-soft);
	}

	.stepper-btn:disabled {
		opacity: 0.4;
		cursor: not-allowed;
	}
</style>
