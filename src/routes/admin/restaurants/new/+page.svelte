<script lang="ts">
	import { enhance } from '$app/forms';
	import type { ActionData } from './$types';

	let { form }: { form: ActionData } = $props();

	let country = $state(form?.values?.country ?? 'SE');
	let currency = $state(form?.values?.currency ?? (country === 'NL' ? 'EUR' : 'SEK'));
	let commitmentMode = $state(form?.values?.commitmentMode ?? 'none');
	let submitting = $state(false);
	let copied = $state(false);
	let branchRows = $state<{ name: string; address: string }[]>(form?.values?.branches ?? []);

	function addBranchRow() {
		branchRows = [...branchRows, { name: '', address: '' }];
	}

	function removeBranchRow(index: number) {
		branchRows = branchRows.filter((_, i) => i !== index);
	}

	function onCountryChange(next: string) {
		country = next;
		currency = next === 'NL' ? 'EUR' : 'SEK';
	}

	async function copyPassword(value: string) {
		try {
			await navigator.clipboard.writeText(value);
			copied = true;
			setTimeout(() => (copied = false), 2000);
		} catch {
			// clipboard API unavailable - the password is still visible to copy manually
		}
	}
</script>

<svelte:head>
	<title>Onboard a restaurant - SessionPilot Admin</title>
</svelte:head>

<div class="page-header">
	<div>
		<h1 class="page-title">Onboard a restaurant</h1>
		<p class="page-sub">Everything set here is fully editable later from the restaurant's admin page.</p>
	</div>
	<a class="btn btn-ghost" href="/admin/restaurants">← All restaurants</a>
</div>

{#if form?.success}
	<div class="card success-card">
		<div class="card-body">
			<div class="success-icon">
				<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M20 6L9 17l-5-5" /></svg>
			</div>
			<h2 class="success-title">{form.restaurantName} is set up</h2>
			<p class="field-hint" style="margin-bottom: 14px;">
				One-time owner login credentials - relay these to the customer now. They won't be shown again.
			</p>
			<div class="cred-row">
				<span class="cred-label">Email</span>
				<code class="cred-value">{form.ownerEmail}</code>
			</div>
			<div class="cred-row">
				<span class="cred-label">Password</span>
				<code class="cred-value">{form.tempPassword}</code>
				<button class="btn btn-ghost" type="button" onclick={() => copyPassword(form.tempPassword)}>{copied ? 'Copied ✓' : 'Copy'}</button>
			</div>
			{#if form.branchWarning}<p class="field-error" style="margin-top: 10px;">{form.branchWarning}</p>{/if}
			<a class="btn btn-primary" style="margin-top: 16px;" href={`/admin/restaurants/${form.restaurantId}`}>
				Open {form.restaurantName}
				<svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12h14M13 5l7 7-7 7" /></svg>
			</a>
		</div>
	</div>
{:else}
	<form
		method="POST"
		action="?/create"
		use:enhance={() => {
			submitting = true;
			return async ({ update }) => {
				await update();
				submitting = false;
			};
		}}
	>
		{#if form?.error}<p class="field-error" style="margin-bottom: 14px;">{form.error}</p>{/if}

		<div class="card" style="margin-bottom: 14px;">
			<div class="card-header"><div style="display: flex; align-items: center; gap: 8px;"><span class="step-badge">1</span><span class="card-title">Legal & setup</span></div></div>
			<div class="card-body">
				<div class="field-grid">
					<div class="field">
						<label class="field-label" for="displayName">Display name</label>
						<input class="field-input" id="displayName" name="displayName" required value={form?.values?.displayName ?? ''} />
					</div>
					<div class="field">
						<label class="field-label" for="legalName">Legal name</label>
						<input class="field-input" id="legalName" name="legalName" required value={form?.values?.legalName ?? ''} />
					</div>
					<div class="field">
						<label class="field-label" for="country">Country</label>
						<select class="field-select" id="country" name="country" value={country} onchange={(e) => onCountryChange(e.currentTarget.value)}>
							<option value="SE">Sweden</option>
							<option value="NL">Netherlands</option>
						</select>
					</div>
					{#if country === 'SE'}
						<div class="field">
							<label class="field-label" for="orgNumber">Org number</label>
							<input class="field-input" id="orgNumber" name="orgNumber" required value={form?.values?.orgNumber ?? ''} />
						</div>
					{:else}
						<div class="field">
							<label class="field-label" for="kvkNumber">KVK number</label>
							<input class="field-input" id="kvkNumber" name="kvkNumber" required value={form?.values?.kvkNumber ?? ''} />
						</div>
					{/if}
					<div class="field">
						<label class="field-label" for="currency">Currency</label>
						<select class="field-select" id="currency" name="currency" bind:value={currency}>
							<option value="SEK">SEK</option>
							<option value="EUR">EUR</option>
						</select>
					</div>
					<div class="field">
						<label class="field-label" for="timeFormat">Time format</label>
						<select class="field-select" id="timeFormat" name="timeFormat" value={form?.values?.timeFormat ?? '24h'}>
							<option value="24h">24-hour</option>
							<option value="12h">12-hour</option>
						</select>
					</div>
					<div class="field" style="grid-column: span 2;">
						<label class="field-label" for="address">Address</label>
						<input class="field-input" id="address" name="address" placeholder="Street, city" value={form?.values?.address ?? ''} />
					</div>
					<div class="field" style="grid-column: span 2;">
						<label class="field-label" for="googleMapsUrl">Google Maps URL</label>
						<input class="field-input" type="url" id="googleMapsUrl" name="googleMapsUrl" placeholder="https://maps.google.com/…" value={form?.values?.googleMapsUrl ?? ''} />
					</div>
				</div>
			</div>
		</div>

		<div class="card" style="margin-bottom: 14px;">
			<div class="card-header"><div style="display: flex; align-items: center; gap: 8px;"><span class="step-badge">2</span><span class="card-title">Billing plan</span></div></div>
			<div class="card-body">
				<div class="field-grid">
					<div class="field">
						<label class="field-label" for="planPriceAmount">Price</label>
						<input class="field-input" type="number" step="0.01" min="0" id="planPriceAmount" name="planPriceAmount" required value={form?.values?.planPriceAmount ?? ''} />
					</div>
					<div class="field">
						<label class="field-label" for="planPricePeriod">Price is denominated as</label>
						<select class="field-select" id="planPricePeriod" name="planPricePeriod" value={form?.values?.planPricePeriod ?? 'annual'}>
							<option value="monthly">Monthly</option>
							<option value="annual">Annual</option>
						</select>
					</div>
					<div class="field">
						<label class="field-label" for="billingFrequency">Invoice</label>
						<select class="field-select" id="billingFrequency" name="billingFrequency" value={form?.values?.billingFrequency ?? 'monthly'}>
							<option value="monthly">Monthly</option>
							<option value="annual">Annually</option>
						</select>
					</div>
					<div class="field">
						<label class="field-label" for="commitmentMode">Commitment</label>
						<select class="field-select" id="commitmentMode" name="commitmentMode" bind:value={commitmentMode}>
							<option value="none">Month-to-month</option>
							<option value="months">Fixed term</option>
						</select>
					</div>
					{#if commitmentMode === 'months'}
						<div class="field">
							<label class="field-label" for="commitmentMonths">Commitment length (months)</label>
							<input class="field-input" type="number" min="1" id="commitmentMonths" name="commitmentMonths" value={form?.values?.commitmentMonths ?? 12} />
						</div>
					{/if}
					<div class="field">
						<label class="field-label" for="commitmentStartDate">Commitment start date</label>
						<input class="field-input" type="date" id="commitmentStartDate" name="commitmentStartDate" value={form?.values?.commitmentStartDate ?? new Date().toISOString().slice(0, 10)} />
					</div>
				</div>
				<p class="field-hint" style="margin-top: 10px;">
					E.g. an annual price billed monthly charges 1/12th of the price each month; an annual price billed annually charges the full amount once a year.
				</p>
			</div>
		</div>

		<div class="card" style="margin-bottom: 14px;">
			<div class="card-header"><div style="display: flex; align-items: center; gap: 8px;"><span class="step-badge">3</span><span class="card-title">Owner account</span></div></div>
			<div class="card-body">
				<div class="field-grid">
					<div class="field">
						<label class="field-label" for="ownerFullName">Owner full name</label>
						<input class="field-input" id="ownerFullName" name="ownerFullName" required value={form?.values?.ownerFullName ?? ''} />
					</div>
					<div class="field">
						<label class="field-label" for="ownerEmail">Owner email</label>
						<input class="field-input" type="email" id="ownerEmail" name="ownerEmail" required value={form?.values?.ownerEmail ?? ''} />
					</div>
				</div>
				<p class="field-hint" style="margin-top: 10px;">
					A login is created immediately with a generated password shown once on the next screen - no email is sent.
				</p>
			</div>
		</div>

		<div class="card" style="margin-bottom: 14px;">
			<div class="card-header"><div style="display: flex; align-items: center; gap: 8px;"><span class="step-badge">4</span><span class="card-title">Branches (optional)</span></div></div>
			<div class="card-body">
				<p class="field-hint" style="margin-bottom: 10px;">
					If the owner already mentioned their locations, add them now so every branch shows up right away - otherwise
					they can add branches themselves later from Restaurant &amp; Branches.
				</p>
				{#each branchRows as row, i (i)}
					<div style="display: flex; gap: 10px; margin-bottom: 10px; align-items: flex-end;">
						<div class="field" style="flex: 1; margin-top: 0;">
							<label class="field-label" for={`branchName-${i}`}>Branch name</label>
							<input class="field-input" id={`branchName-${i}`} name="branchName" placeholder="e.g. Downtown" required bind:value={row.name} />
						</div>
						<div class="field" style="flex: 1; margin-top: 0;">
							<label class="field-label" for={`branchAddress-${i}`}>Address (optional)</label>
							<input class="field-input" id={`branchAddress-${i}`} name="branchAddress" bind:value={row.address} />
						</div>
						<button class="btn btn-ghost icon-btn" type="button" onclick={() => removeBranchRow(i)} title="Remove branch" aria-label="Remove branch">
							<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
								<path d="M3 6h18M8 6V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2m3 0v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6h14z" />
							</svg>
						</button>
					</div>
				{/each}
				<button class="btn btn-ghost" type="button" onclick={addBranchRow}>+ Add a branch</button>
			</div>
		</div>

		<button class="btn btn-primary" type="submit" disabled={submitting}>{submitting ? 'Creating…' : 'Create restaurant'}</button>
	</form>
{/if}

<style>
	.field-grid {
		display: grid;
		grid-template-columns: repeat(auto-fit, minmax(200px, 1fr));
		gap: 12px;
	}

	.cred-row {
		display: flex;
		align-items: center;
		gap: 10px;
		padding: 8px 0;
		border-bottom: 1px solid var(--border-2);
	}

	.cred-label {
		font-size: 12px;
		color: var(--muted);
		width: 70px;
		flex: 0 0 auto;
	}

	.cred-value {
		font-size: 13px;
		background: var(--surface-2);
		padding: 3px 8px;
		border-radius: var(--radius-sm);
		flex: 1;
	}

	.step-badge {
		width: 20px;
		height: 20px;
		border-radius: 50%;
		background: var(--primary-soft);
		color: var(--primary-dark);
		font-size: 11px;
		font-weight: 700;
		display: flex;
		align-items: center;
		justify-content: center;
		flex: 0 0 auto;
	}

	.success-card {
		max-width: 480px;
	}

	.success-icon {
		width: 44px;
		height: 44px;
		border-radius: 50%;
		background: #e5f7ec;
		color: var(--success);
		display: flex;
		align-items: center;
		justify-content: center;
		margin-bottom: 12px;
	}

	.success-title {
		font-size: 17px;
		font-weight: 700;
		letter-spacing: -0.01em;
		margin-bottom: 4px;
	}
</style>
