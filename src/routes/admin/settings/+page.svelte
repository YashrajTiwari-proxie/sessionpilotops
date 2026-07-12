<script lang="ts">
	import { enhance } from '$app/forms';
	import type { ActionData, PageData } from './$types';

	let { data, form }: { data: PageData; form: ActionData } = $props();
</script>

{#snippet sectionIcon(path: string)}
	<span class="section-icon">
		<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">{@html path}</svg>
	</span>
{/snippet}

<svelte:head>
	<title>Company Settings - SessionPilot Admin</title>
</svelte:head>

<div class="page-header">
	<div>
		<h1 class="page-title">Company Settings</h1>
		<p class="page-sub">SessionPilot's own legal and bank details, printed on every invoice.</p>
	</div>
</div>

{#if !data.company}
	<p class="field-error">Company settings row not found - check migration 0018 was applied.</p>
{:else}
	<form method="POST" action="?/update" use:enhance>
		<input type="hidden" name="id" value={data.company.id} />

		<div class="card" style="margin-bottom: 16px;">
			<div class="card-header">
				{@render sectionIcon('<path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><path d="M14 2v6h6"/>')}
				<span class="card-title">Legal details</span>
			</div>
			<div class="card-body">
				<div class="field-grid">
					<div class="field">
						<label class="field-label" for="legalName">Legal name</label>
						<input class="field-input" id="legalName" name="legalName" required value={data.company.legal_name} />
					</div>
					<div class="field">
						<label class="field-label" for="country">Country</label>
						<input class="field-input" id="country" name="country" value={data.company.country} />
					</div>
					<div class="field">
						<label class="field-label" for="kvkNumber">KVK number</label>
						<input class="field-input" id="kvkNumber" name="kvkNumber" value={data.company.kvk_number ?? ''} />
					</div>
					<div class="field">
						<label class="field-label" for="branchNumber">Branch number</label>
						<input class="field-input" id="branchNumber" name="branchNumber" value={data.company.branch_number ?? ''} />
					</div>
					<div class="field">
						<label class="field-label" for="vatNumber">BTW number</label>
						<input class="field-input" id="vatNumber" name="vatNumber" value={data.company.vat_number ?? ''} />
					</div>
					<div class="field">
						<label class="field-label" for="addressLine1">Address line 1</label>
						<input class="field-input" id="addressLine1" name="addressLine1" value={data.company.address_line1 ?? ''} />
					</div>
					<div class="field">
						<label class="field-label" for="addressLine2">Address line 2</label>
						<input class="field-input" id="addressLine2" name="addressLine2" value={data.company.address_line2 ?? ''} />
					</div>
					<div class="field">
						<label class="field-label" for="postalCode">Postal code</label>
						<input class="field-input" id="postalCode" name="postalCode" value={data.company.postal_code ?? ''} />
					</div>
					<div class="field">
						<label class="field-label" for="city">City</label>
						<input class="field-input" id="city" name="city" value={data.company.city ?? ''} />
					</div>
					<div class="field">
						<label class="field-label" for="email">Email</label>
						<input class="field-input" type="email" id="email" name="email" value={data.company.email ?? ''} />
					</div>
					<div class="field">
						<label class="field-label" for="phone">Phone</label>
						<input class="field-input" id="phone" name="phone" value={data.company.phone ?? ''} />
					</div>
				</div>
			</div>
		</div>

		<div class="card" style="margin-bottom: 16px;">
			<div class="card-header">
				{@render sectionIcon('<path d="M12 1v22M17 5H9.5a3.5 3.5 0 0 0 0 7h5a3.5 3.5 0 0 1 0 7H6"/>')}
				<span class="card-title">Bank details</span>
			</div>
			<div class="card-body">
				<div class="field-grid">
					<div class="field">
						<label class="field-label" for="bankName">Bank name</label>
						<input class="field-input" id="bankName" name="bankName" value={data.company.bank_name ?? ''} />
					</div>
					<div class="field">
						<label class="field-label" for="iban">IBAN</label>
						<input class="field-input" id="iban" name="iban" value={data.company.iban ?? ''} />
					</div>
					<div class="field">
						<label class="field-label" for="bic">BIC / SWIFT</label>
						<input class="field-input" id="bic" name="bic" value={data.company.bic ?? ''} />
					</div>
				</div>
			</div>
		</div>

		{#if form?.error}<p class="field-error" style="margin-bottom: 10px;">{form.error}</p>{/if}
		{#if form?.success}<p class="field-hint" style="margin-bottom: 10px; color: var(--success);">Saved.</p>{/if}
		<button class="btn btn-primary" type="submit">Save</button>
	</form>
{/if}

<style>
	.field-grid {
		display: grid;
		grid-template-columns: repeat(auto-fit, minmax(200px, 1fr));
		gap: 12px;
	}

	.section-icon {
		width: 24px;
		height: 24px;
		border-radius: var(--radius-sm);
		background: var(--primary-soft);
		color: var(--primary-dark);
		display: flex;
		align-items: center;
		justify-content: center;
		flex: 0 0 auto;
	}

	.card-header {
		gap: 8px;
		justify-content: flex-start;
	}
</style>
