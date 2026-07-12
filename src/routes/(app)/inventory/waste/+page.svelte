<script lang="ts">
	import { enhance } from '$app/forms';
	import EmptyState from '$lib/components/EmptyState.svelte';
	import Modal from '$lib/components/Modal.svelte';
	import InventorySubnav from '../InventorySubnav.svelte';
	import { currencySymbol, formatCurrency } from '$lib/currency';
	import type { ActionData, PageData } from './$types';

	let { data, form }: { data: PageData; form: ActionData } = $props();
	let currency = $derived(data.restaurant?.currency ?? 'SEK');

	let showLogWaste = $state(false);
</script>

<svelte:head>
	<title>Waste Log - SessionPilot OPS</title>
</svelte:head>

<div class="page-header">
	<div>
		<h1 class="page-title">Inventory & Waste</h1>
		<p class="page-sub">Record what goes to waste and see the recent history.</p>
	</div>
	{#if data.canManage}
		<button class="btn btn-primary" onclick={() => (showLogWaste = true)}>+ Log waste</button>
	{/if}
</div>

<InventorySubnav pendingRequests={data.pendingRequests} showWaste={data.canManage} />

{#if form?.error}
	<p class="field-error" style="margin-bottom: 14px;">{form.error}</p>
{/if}

{#if !data.canManage}
	<div class="card" style="min-height: 90px; position: relative;">
		<EmptyState message="Only owners, managers and supervisors can view the waste log." />
	</div>
{:else}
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
