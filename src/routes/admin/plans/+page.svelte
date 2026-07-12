<script lang="ts">
	import { enhance } from '$app/forms';
	import type { ActionData, PageData } from './$types';

	let { data, form }: { data: PageData; form: ActionData } = $props();

	let newTierName = $state('');
	let renamingId = $state<string | null>(null);
</script>

<svelte:head>
	<title>Plans - Super Admin</title>
</svelte:head>

<div class="page-header">
	<div>
		<h1 class="page-title">Plans</h1>
		<p class="page-sub">Define the feature set each subscription tier includes. Assign restaurants to a tier from their detail page.</p>
	</div>
</div>

{#if form?.error}<p class="field-error" style="margin-bottom: 16px;">{form.error}</p>{/if}

<div class="card" style="margin-bottom: 20px;">
	<div class="card-header"><span class="card-title">New plan</span></div>
	<div class="card-body">
		<form
			method="POST"
			action="?/createTier"
			use:enhance={() => {
				return async ({ update, result }) => {
					await update();
					if (result.type === 'success') newTierName = '';
				};
			}}
			style="display: flex; gap: 10px;"
		>
			<input class="field-input" style="flex: 1;" name="name" placeholder="e.g. Pro" bind:value={newTierName} required />
			<button class="btn btn-primary" type="submit">Add plan</button>
		</form>
	</div>
</div>

<div style="display: flex; flex-direction: column; gap: 16px;">
	{#each data.tiers as tier (tier.id)}
		<div class="card">
			<div class="card-header">
				{#if renamingId === tier.id}
					<form
						method="POST"
						action="?/renameTier"
						use:enhance={() => {
							return async ({ update }) => {
								await update();
								renamingId = null;
							};
						}}
						style="display: flex; gap: 8px; flex: 1;"
					>
						<input type="hidden" name="id" value={tier.id} />
						<input class="field-input" name="name" value={tier.name} required />
						<button class="btn btn-primary" type="submit">Save</button>
						<button class="btn btn-ghost" type="button" onclick={() => (renamingId = null)}>Cancel</button>
					</form>
				{:else}
					<span class="card-title">{tier.name}</span>
					<div style="display: flex; align-items: center; gap: 10px;">
						<span class="badge muted">{tier.restaurantCount} restaurant{tier.restaurantCount === 1 ? '' : 's'}</span>
						<button class="btn btn-ghost" type="button" onclick={() => (renamingId = tier.id)}>Rename</button>
						{#if tier.restaurantCount === 0}
							<form method="POST" action="?/deleteTier" use:enhance>
								<input type="hidden" name="id" value={tier.id} />
								<button class="btn btn-ghost icon-btn" title="Delete plan" type="submit">
									<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
										<path d="M3 6h18M8 6V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2m3 0v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6h14z" />
									</svg>
								</button>
							</form>
						{/if}
					</div>
				{/if}
			</div>
			<div class="card-body" style="padding: 6px 14px 14px;">
				<form method="POST" action="?/updateLimits" use:enhance style="display: flex; gap: 12px; margin-bottom: 14px; flex-wrap: wrap;">
					<input type="hidden" name="id" value={tier.id} />
					<div class="field" style="flex: 1; min-width: 160px; margin-top: 0;">
						<label class="field-label" for={`branchLimit-${tier.id}`}>Branch limit</label>
						<input class="field-input" type="number" min="1" id={`branchLimit-${tier.id}`} name="branchLimit" value={tier.branch_limit ?? ''} placeholder="Unlimited" />
					</div>
					<div class="field" style="flex: 1; min-width: 160px; margin-top: 0;">
						<label class="field-label" for={`employeeLimit-${tier.id}`}>Employee limit</label>
						<input class="field-input" type="number" min="1" id={`employeeLimit-${tier.id}`} name="employeeLimit" value={tier.employee_limit ?? ''} placeholder="Unlimited" />
					</div>
					<button class="btn btn-ghost" type="submit" style="align-self: flex-end;">Save limits</button>
					{#if form?.savedLimitsFor === tier.id}<span class="field-hint save-ok" style="align-self: center;">Saved.</span>{/if}
				</form>
				<form method="POST" action="?/updateFeatures" use:enhance>
					<input type="hidden" name="tierId" value={tier.id} />
					<div class="feature-list">
						{#each tier.features as f (f.key)}
							<label class="feature-row">
								<span>{f.label}</span>
								<span class="toggle">
									<input type="checkbox" name={f.key} checked={f.enabled} />
									<span class="toggle-track"></span>
								</span>
							</label>
						{/each}
					</div>
					{#if form?.savedTierId === tier.id}<p class="field-hint save-ok" style="margin-top: 10px;">Saved.</p>{/if}
					<button class="btn btn-primary" style="margin-top: 12px;" type="submit">Save features</button>
				</form>
			</div>
		</div>
	{/each}
</div>

<style>
	.feature-list {
		display: flex;
		flex-direction: column;
	}

	.feature-row {
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: 10px;
		font-size: 13px;
		padding: 10px 4px;
		border-bottom: 1px solid var(--border-2);
		cursor: pointer;
	}

	.feature-row:last-child {
		border-bottom: none;
	}

	.save-ok {
		color: var(--success);
	}
</style>
