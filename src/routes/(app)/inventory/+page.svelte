<script lang="ts">
	import { enhance } from '$app/forms';
	import EmptyState from '$lib/components/EmptyState.svelte';
	import Modal from '$lib/components/Modal.svelte';
	import { currencySymbol, formatCurrency } from '$lib/currency';
	import type { ActionData, PageData } from './$types';

	let { data, form }: { data: PageData; form: ActionData } = $props();
	let currency = $derived(data.restaurant?.currency ?? 'SEK');

	const CATEGORIES = ['ingredient', 'packaging', 'consumable', 'chemical'];
	let showAddItem = $state(false);
	let showLogWaste = $state(false);
</script>

<svelte:head>
	<title>Inventory - SessionPilot OPS</title>
</svelte:head>

<div class="page-header">
	<div>
		<h1 class="page-title">Inventory & Waste</h1>
		<p class="page-sub">Track stock levels and record what goes to waste.</p>
	</div>
	<div style="display: flex; gap: 8px;">
		<button class="btn btn-ghost" onclick={() => (showLogWaste = true)}>+ Log waste</button>
		{#if data.canManage}
			<button class="btn btn-primary" onclick={() => (showAddItem = true)}>+ Add inventory item</button>
		{/if}
	</div>
</div>

{#if form?.error}
	<p class="field-error" style="margin-bottom: 14px;">{form.error}</p>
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
					<label class="field-label" for="minStock">Min stock</label>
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
{/if}

<p class="section-label" style="margin-bottom: 8px;">Stock</p>
{#if data.items.length === 0}
	<div class="card" style="min-height: 90px; position: relative; margin-bottom: 20px;">
		<EmptyState message="No inventory items yet." />
	</div>
{:else}
	<div style="display: flex; flex-direction: column; gap: 6px; margin-bottom: 20px;">
		{#each data.items as item (item.id)}
			<div class="card">
				<div class="card-body" style="display: flex; justify-content: space-between; align-items: center; flex-wrap: wrap; gap: 8px;">
					<div>
						<p style="font-size: 13px; font-weight: 500;">{item.name}</p>
						<p style="font-size: 11px; color: var(--muted);">
							{item.category} · {item.current_stock} {item.unit} (min {item.min_stock})
							{#if item.expiry_date} · expires {item.expiry_date}{/if}
						</p>
					</div>
					<div style="display: flex; align-items: center; gap: 8px;">
						{#if item.current_stock <= item.min_stock}
							<span class="badge {item.current_stock === 0 ? 'danger' : 'muted'}">{item.current_stock === 0 ? 'Out of stock' : 'Low stock'}</span>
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
