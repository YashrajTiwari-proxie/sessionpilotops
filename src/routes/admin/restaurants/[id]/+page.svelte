<script lang="ts">
	import { enhance } from '$app/forms';
	import EmptyState from '$lib/components/EmptyState.svelte';
	import InvoiceRow from '$lib/components/InvoiceRow.svelte';
	import { formatCurrency } from '$lib/currency';
	import type { ActionData, PageData } from './$types';

	let { data, form }: { data: PageData; form: ActionData } = $props();

	let country = $state(data.restaurant.country ?? 'SE');
	let commitmentMode = $state(data.restaurant.commitment_months ? 'months' : 'none');
	let showLockForm = $state(false);
	let showArchiveForm = $state(false);
	let showContractForm = $state(false);


	function computeAnnualFeePreview() {
		const amount = data.restaurant.plan_price_amount ?? 0;
		return data.restaurant.plan_price_period === 'monthly' ? Math.round(amount * 12 * 100) / 100 : amount;
	}
</script>

{#snippet sectionIcon(path: string)}
	<span class="section-icon">
		<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">{@html path}</svg>
	</span>
{/snippet}

<svelte:head>
	<title>{data.restaurant.name} - SessionPilot Admin</title>
</svelte:head>

<a href="/admin/restaurants" class="back-link">&larr; All restaurants</a>

<div class="page-header">
	<div>
		<h1 class="page-title">
			{data.restaurant.name}
			{#if data.restaurant.archived_at}
				<span class="badge muted" style="margin-left: 8px;">Archived</span>
			{:else if data.restaurant.is_locked}
				<span class="badge danger" style="margin-left: 8px;">Locked</span>
			{/if}
		</h1>
		<p class="page-sub">{data.restaurant.legal_name}</p>
		{#if data.restaurant.address}
			<p class="page-sub location-line">
				<svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 1 1 18 0z" /><circle cx="12" cy="10" r="3" /></svg>
				{data.restaurant.address}
				{#if data.restaurant.google_maps_url}
					<a href={data.restaurant.google_maps_url} target="_blank" rel="noreferrer" class="map-link">Open in Maps ↗</a>
				{/if}
			</p>
		{/if}
	</div>
</div>

<div class="stat-row">
	<div class="stat-tile">
		<div class="stat-top">
			<span class="stat-label">Total received</span>
			<span class="stat-icon">
				<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 1v22M17 5H9.5a3.5 3.5 0 0 0 0 7h5a3.5 3.5 0 0 1 0 7H6" /></svg>
			</span>
		</div>
		<span class="stat-number">{formatCurrency(data.totalReceived, data.restaurant.currency)}</span>
		<span class="stat-caption">across {data.invoices.filter((i) => i.status === 'paid').length} paid invoice{data.invoices.filter((i) => i.status === 'paid').length === 1 ? '' : 's'}</span>
	</div>
	<div class="stat-tile">
		<div class="stat-top">
			<span class="stat-label">Current plan</span>
			<span class="stat-icon">
				<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="2" y="6" width="20" height="12" rx="2" /><circle cx="12" cy="12" r="2.5" /></svg>
			</span>
		</div>
		<span class="stat-number">{data.restaurant.plan_price_amount ? formatCurrency(data.restaurant.plan_price_amount, data.restaurant.currency) : '—'}</span>
		<span class="stat-caption">{data.restaurant.plan_price_period ?? 'not set'} · billed {data.restaurant.billing_frequency ?? '—'}</span>
	</div>
	<div class="stat-tile">
		<div class="stat-top">
			<span class="stat-label">Commitment</span>
			<span class="stat-icon">
				<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="4" width="18" height="18" rx="2" /><path d="M16 2v4M8 2v4M3 10h18" /></svg>
			</span>
		</div>
		<span class="stat-number">{data.restaurant.commitment_months ? `${data.restaurant.commitment_months}mo` : 'None'}</span>
		<span class="stat-caption">{data.restaurant.commitment_start_date ? `from ${data.restaurant.commitment_start_date}` : 'month-to-month'}</span>
	</div>
</div>

<!-- Legal & setup -->
<div class="card" style="margin-bottom: 16px;">
	<div class="card-header">
		{@render sectionIcon('<path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><path d="M14 2v6h6"/>')}
		<span class="card-title">Legal & setup</span>
	</div>
	<div class="card-body">
		<form method="POST" action="?/updateLegal" use:enhance>
			<div class="field-grid">
				<div class="field">
					<label class="field-label" for="name">Display name</label>
					<input class="field-input" id="name" name="name" required value={data.restaurant.name} />
				</div>
				<div class="field">
					<label class="field-label" for="legalName">Legal name</label>
					<input class="field-input" id="legalName" name="legalName" required value={data.restaurant.legal_name ?? ''} />
				</div>
				<div class="field">
					<label class="field-label" for="country">Country</label>
					<select class="field-select" id="country" name="country" bind:value={country}>
						<option value="SE">Sweden</option>
						<option value="NL">Netherlands</option>
					</select>
				</div>
				{#if country === 'SE'}
					<div class="field">
						<label class="field-label" for="orgNumber">Org number</label>
						<input class="field-input" id="orgNumber" name="orgNumber" value={data.restaurant.org_number ?? ''} />
					</div>
				{:else}
					<div class="field">
						<label class="field-label" for="kvkNumber">KVK number</label>
						<input class="field-input" id="kvkNumber" name="kvkNumber" value={data.restaurant.kvk_number ?? ''} />
					</div>
				{/if}
				<div class="field">
					<label class="field-label" for="branchNumber">Branch number (optional)</label>
					<input class="field-input" id="branchNumber" name="branchNumber" value={data.restaurant.branch_number ?? ''} />
				</div>
				<div class="field">
					<label class="field-label" for="currency">Currency</label>
					<select class="field-select" id="currency" name="currency" value={data.restaurant.currency}>
						<option value="SEK">SEK</option>
						<option value="EUR">EUR</option>
					</select>
				</div>
				<div class="field">
					<label class="field-label" for="timeFormat">Time format</label>
					<select class="field-select" id="timeFormat" name="timeFormat" value={data.restaurant.time_format}>
						<option value="24h">24-hour</option>
						<option value="12h">12-hour</option>
					</select>
				</div>
				<div class="field" style="grid-column: span 2;">
					<label class="field-label" for="address">Address</label>
					<input class="field-input" id="address" name="address" placeholder="Street, city" value={data.restaurant.address ?? ''} />
				</div>
				<div class="field" style="grid-column: span 2;">
					<label class="field-label" for="googleMapsUrl">Google Maps URL</label>
					<input class="field-input" type="url" id="googleMapsUrl" name="googleMapsUrl" placeholder="https://maps.google.com/…" value={data.restaurant.google_maps_url ?? ''} />
				</div>
			</div>
			{#if form?.section === 'legal' && form?.error}<p class="field-error" style="margin-top: 10px;">{form.error}</p>{/if}
			{#if form?.section === 'legal' && form?.success}<p class="field-hint save-ok" style="margin-top: 10px;">Saved.</p>{/if}
			<button class="btn btn-primary" style="margin-top: 12px;" type="submit">Save</button>
		</form>
	</div>
</div>

<!-- Billing plan -->
<div class="card" style="margin-bottom: 16px;">
	<div class="card-header">
		{@render sectionIcon('<path d="M12 1v22M17 5H9.5a3.5 3.5 0 0 0 0 7h5a3.5 3.5 0 0 1 0 7H6"/>')}
		<span class="card-title">Billing plan</span>
	</div>
	<div class="card-body">
		<form method="POST" action="?/updatePlan" use:enhance>
			<div class="field-grid">
				<div class="field">
					<label class="field-label" for="planPriceAmount">Price</label>
					<input class="field-input" type="number" step="0.01" min="0" id="planPriceAmount" name="planPriceAmount" required value={data.restaurant.plan_price_amount ?? ''} />
				</div>
				<div class="field">
					<label class="field-label" for="planPricePeriod">Price is denominated as</label>
					<select class="field-select" id="planPricePeriod" name="planPricePeriod" value={data.restaurant.plan_price_period ?? 'annual'}>
						<option value="monthly">Monthly</option>
						<option value="annual">Annual</option>
					</select>
				</div>
				<div class="field">
					<label class="field-label" for="billingFrequency">Invoice</label>
					<select class="field-select" id="billingFrequency" name="billingFrequency" value={data.restaurant.billing_frequency ?? 'monthly'}>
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
						<input class="field-input" type="number" min="1" id="commitmentMonths" name="commitmentMonths" value={data.restaurant.commitment_months ?? 12} />
					</div>
				{/if}
				<div class="field">
					<label class="field-label" for="commitmentStartDate">Commitment start date</label>
					<input class="field-input" type="date" id="commitmentStartDate" name="commitmentStartDate" value={data.restaurant.commitment_start_date ?? ''} />
				</div>
				<div class="field">
					<label class="field-label" for="employeeLimit">Employee limit override</label>
					<input class="field-input" type="number" min="1" id="employeeLimit" name="employeeLimit" value={data.restaurant.employee_limit ?? ''} />
					<span class="field-hint">Blank = use the assigned plan's limit. Also used on the contract.</span>
				</div>
				<div class="field">
					<label class="field-label" for="branchLimit">Branch limit override</label>
					<input class="field-input" type="number" min="1" id="branchLimit" name="branchLimit" value={data.restaurant.branch_limit ?? ''} />
					<span class="field-hint">Blank = use the assigned plan's limit.</span>
				</div>
			</div>
			<div class="field" style="margin-top: 10px;">
				<label class="field-label" for="note">Note (kept in plan history)</label>
				<input class="field-input" id="note" name="note" placeholder="e.g. upgraded to annual plan" />
			</div>
			{#if form?.section === 'plan' && form?.error}<p class="field-error" style="margin-top: 10px;">{form.error}</p>{/if}
			{#if form?.section === 'plan' && form?.success}<p class="field-hint save-ok" style="margin-top: 10px;">Plan updated.</p>{/if}
			<button class="btn btn-primary" style="margin-top: 12px;" type="submit">Save plan</button>
		</form>

		{#if data.planHistory.length > 0}
			<p class="section-label" style="margin: 20px 0 8px;">Plan history</p>
			<div class="table-wrap">
				<table class="payroll-table">
					<thead>
						<tr>
							<th>Changed</th>
							<th>By</th>
							<th class="num">Price</th>
							<th>Billed</th>
							<th>Commitment</th>
							<th>Note</th>
						</tr>
					</thead>
					<tbody>
						{#each data.planHistory as h (h.id)}
							<tr>
								<td>{new Date(h.changed_at).toLocaleString()}</td>
								<td>{h.profiles?.full_name ?? '—'}</td>
								<td class="num">{h.plan_price_amount ? formatCurrency(h.plan_price_amount, h.currency ?? data.restaurant.currency) : '—'} / {h.plan_price_period ?? '—'}</td>
								<td>{h.billing_frequency ?? '—'}</td>
								<td>{h.commitment_months ? `${h.commitment_months}mo` : 'month-to-month'}</td>
								<td>{h.note ?? '—'}</td>
							</tr>
						{/each}
					</tbody>
				</table>
			</div>
		{/if}
	</div>
</div>

<!-- Contract -->
<div class="card" style="margin-bottom: 16px;">
	<div class="card-header">
		{@render sectionIcon('<path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><path d="M14 2v6h6"/><path d="M9 13h6M9 17h6"/>')}
		<span class="card-title">Contract</span>
	</div>
	<div class="card-body">
		{#if data.contracts.length === 0}
			<p class="field-hint" style="margin-bottom: 10px;">No contract generated yet.</p>
		{:else}
			{@const active = data.contracts.find((c) => c.status === 'active')}
			{#if active}
				<p class="field-hint" style="margin-bottom: 10px;">
					Version {active.version} active · {formatCurrency(active.annual_fee, active.currency)}/year · {active.effective_date} → {active.term_end_date}
					{#if active.employee_limit} · up to {active.employee_limit} employees{/if}
				</p>
			{/if}
		{/if}

		{#if form?.section === 'contract' && form?.error}<p class="field-error" style="margin-bottom: 10px;">{form.error}</p>{/if}
		{#if form?.section === 'contract' && form?.success}<p class="field-hint save-ok" style="margin-bottom: 10px;">Contract generated.</p>{/if}

		{#if showContractForm}
			<form
				method="POST"
				action="?/generateContract"
				use:enhance={() => {
					return async ({ update }) => {
						await update();
						showContractForm = false;
					};
				}}
			>
				<div class="field-grid">
					<div class="field">
						<label class="field-label" for="effectiveDate">Effective date</label>
						<input class="field-input" type="date" id="effectiveDate" name="effectiveDate" value={data.restaurant.commitment_start_date ?? data.today} required />
					</div>
					<div class="field">
						<label class="field-label" for="contractEmployeeLimit">Employee limit</label>
						<input class="field-input" type="number" min="1" id="contractEmployeeLimit" name="employeeLimit" value={data.restaurant.employee_limit ?? 15} />
					</div>
				</div>
				<div class="field" style="margin-top: 10px;">
					<label class="field-label" for="contractNote">Note (kept in contract history)</label>
					<input class="field-input" id="contractNote" name="note" placeholder="e.g. renewed at new pricing" />
				</div>
				<p class="field-hint" style="margin-top: 10px;">
					Term runs one year from the effective date, at {data.restaurant.plan_price_amount ? formatCurrency(computeAnnualFeePreview(), data.restaurant.currency) : '—'}/year.
					{#if data.contracts.some((c) => c.status === 'active')}This supersedes the current active version.{/if}
				</p>
				<div style="display: flex; gap: 8px; margin-top: 10px;">
					<button class="btn btn-primary" type="submit">Generate</button>
					<button class="btn btn-ghost" type="button" onclick={() => (showContractForm = false)}>Cancel</button>
				</div>
			</form>
		{:else}
			<button class="btn btn-primary" type="button" onclick={() => (showContractForm = true)} disabled={!data.restaurant.plan_price_amount}>
				{data.contracts.length === 0 ? 'Generate contract' : 'Generate updated contract'}
			</button>
			{#if !data.restaurant.plan_price_amount}<p class="field-hint" style="margin-top: 8px;">Set a billing plan above first.</p>{/if}
		{/if}

		{#if data.contracts.length > 0}
			<p class="section-label" style="margin: 20px 0 8px;">Contract history</p>
			<div class="table-wrap">
				<table class="payroll-table">
					<thead>
						<tr>
							<th>Version</th>
							<th>Status</th>
							<th>Effective</th>
							<th>Term end</th>
							<th class="num">Annual fee</th>
							<th></th>
						</tr>
					</thead>
					<tbody>
						{#each data.contracts as c (c.id)}
							<tr>
								<td>{c.version}</td>
								<td><span class="badge {c.status === 'active' ? 'success' : 'muted'}">{c.status}</span></td>
								<td>{c.effective_date}</td>
								<td>{c.term_end_date}</td>
								<td class="num">{formatCurrency(c.annual_fee, c.currency)}</td>
								<td class="invoice-actions">
									<a class="btn btn-ghost" href={`/admin/contracts/${c.id}/pdf`} target="_blank">PDF</a>
									<a class="btn btn-ghost" href={`/admin/contracts/${c.id}/docx`}>DOCX</a>
								</td>
							</tr>
						{/each}
					</tbody>
				</table>
			</div>
		{/if}
	</div>
</div>

<!-- Feature flags -->
<div class="card" style="margin-bottom: 16px;">
	<div class="card-header">
		{@render sectionIcon('<path d="M17 3a1 1 0 0 1 1 1v2a1 1 0 0 1-1 1H3v6h14a1 1 0 0 1 1 1v2a1 1 0 0 1-1 1H3"/>')}
		<span class="card-title">Feature flags</span>
	</div>
	<div class="card-body" style="padding: 6px 14px 14px;">
		<form method="POST" action="?/updatePlanTier" use:enhance style="display: flex; gap: 10px; align-items: flex-end; margin-bottom: 14px; padding-bottom: 14px; border-bottom: 1px solid var(--border-2);">
			<div class="field" style="flex: 1; margin: 0;">
				<label class="field-label" for="planTierId">Plan tier</label>
				<select class="field-select" id="planTierId" name="planTierId">
					<option value="">No tier (all keys default on)</option>
					{#each data.tiers as t}
						<option value={t.id} selected={t.id === data.restaurant.plan_tier_id}>{t.name}</option>
					{/each}
				</select>
			</div>
			<button class="btn btn-ghost" type="submit">Save tier</button>
		</form>
		<p class="field-hint" style="margin-bottom: 10px;">
			The tier sets defaults for every key below; anything you toggle here overrides the tier for this restaurant only.
		</p>
		<form method="POST" action="?/updateFeatures" use:enhance>
			<div class="feature-list">
				{#each data.features as f (f.key)}
					<label class="feature-row">
						<span>{f.label}</span>
						<span class="toggle">
							<input type="checkbox" name={f.key} checked={f.enabled} />
							<span class="toggle-track"></span>
						</span>
					</label>
				{/each}
			</div>
			{#if form?.section === 'features' && form?.success}<p class="field-hint save-ok" style="margin-top: 10px;">Saved.</p>{/if}
			<button class="btn btn-primary" style="margin-top: 12px;" type="submit">Save features</button>
		</form>
	</div>
</div>

<!-- Access -->
<div class="card" style="margin-bottom: 16px;">
	<div class="card-header">
		{@render sectionIcon('<rect x="3" y="11" width="18" height="11" rx="2"/><path d="M7 11V7a5 5 0 0 1 10 0v4"/>')}
		<span class="card-title">Access</span>
	</div>
	<div class="card-body">
		<p class="panel-label" style="margin-bottom: 8px;">Owner login</p>
		<p class="field-hint" style="margin-bottom: 10px;">
			{data.ownerEmail ?? 'Unknown email'} · the owner can't reset their own password by email - they contact you, and you reset it here.
		</p>
		{#if form?.section === 'password' && form?.error}<p class="field-error" style="margin-bottom: 10px;">{form.error}</p>{/if}
		{#if form?.section === 'password' && form?.tempPassword}
			<div class="cred-row">
				<span class="cred-label">New password</span>
				<code class="cred-value">{form.tempPassword}</code>
			</div>
			<p class="field-hint" style="margin: 6px 0 10px;">Relay this to the owner now - it won't be shown again.</p>
		{/if}
		<form method="POST" action="?/resetOwnerPassword" use:enhance style="margin-bottom: 18px;">
			<button class="btn btn-ghost" type="submit">Reset owner password</button>
		</form>

		{#if data.restaurant.archived_at}
			<p class="panel-label" style="margin-bottom: 8px;">Archive</p>
			<p class="field-hint" style="margin-bottom: 10px;">
				Archived on {data.restaurant.archived_at.slice(0, 10)}. Kept in history, locked out of the app. Restoring re-activates access.
			</p>
			<form method="POST" action="?/restoreRestaurant" use:enhance>
				<button class="btn btn-primary" type="submit">Restore from archive</button>
			</form>
		{:else}
			<p class="panel-label" style="margin-bottom: 8px;">Lock</p>
			{#if data.restaurant.is_locked}
				<p class="field-hint" style="margin-bottom: 10px;">
					Locked{data.restaurant.locked_reason ? `: ${data.restaurant.locked_reason}` : ''}. Every user at this restaurant is blocked from the app.
				</p>
				<form method="POST" action="?/toggleLock" use:enhance>
					<input type="hidden" name="lock" value="false" />
					<button class="btn btn-primary" type="submit">Unlock restaurant</button>
				</form>
			{:else if showLockForm}
				<form method="POST" action="?/toggleLock" use:enhance={() => { return async ({ update }) => { await update(); showLockForm = false; }; }}>
					<input type="hidden" name="lock" value="true" />
					<div class="field">
						<label class="field-label" for="reason">Reason (shown to the restaurant)</label>
						<input class="field-input" id="reason" name="reason" placeholder="e.g. unpaid invoice SP-000004" />
					</div>
					<div style="display: flex; gap: 8px; margin-top: 10px;">
						<button class="btn btn-danger" type="submit">Confirm lock</button>
						<button class="btn btn-ghost" type="button" onclick={() => (showLockForm = false)}>Cancel</button>
					</div>
				</form>
			{:else}
				<button class="btn btn-danger" type="button" onclick={() => (showLockForm = true)}>Lock restaurant</button>
			{/if}

			<p class="panel-label" style="margin: 18px 0 8px;">Archive</p>
			{#if showArchiveForm}
				<p class="field-hint" style="margin-bottom: 10px;">
					This restaurant, its employees, invoices and contracts stay in the database for history - it just gets locked out and moved out of the active list.
				</p>
				<form method="POST" action="?/archiveRestaurant" use:enhance={() => { return async ({ update }) => { await update(); showArchiveForm = false; }; }}>
					<div style="display: flex; gap: 8px;">
						<button class="btn btn-danger" type="submit">Confirm archive</button>
						<button class="btn btn-ghost" type="button" onclick={() => (showArchiveForm = false)}>Cancel</button>
					</div>
				</form>
			{:else}
				<button class="btn btn-ghost" type="button" onclick={() => (showArchiveForm = true)}>Archive restaurant</button>
			{/if}
		{/if}
	</div>
</div>

<!-- Invoices -->
<div class="card">
	<div class="card-header">
		{@render sectionIcon('<path d="M6 2h12v20l-3-2-3 2-3-2-3 2V2z"/><path d="M9 7h6M9 11h6"/>')}
		<span class="card-title">Invoices</span>
	</div>
	<div class="card-body">
		<form method="POST" action="?/generateInvoice" use:enhance class="generate-row">
			<div class="field" style="margin: 0;">
				<label class="field-label" for="periodStart">Period start (1st of the month)</label>
				<input class="field-input" type="date" id="periodStart" name="periodStart" value={data.currentMonthStart} max={data.currentMonthStart} />
			</div>
			<button class="btn btn-primary" type="submit">Generate invoice</button>
		</form>
		{#if form?.section === 'invoices' && form?.error}<p class="field-error" style="margin-bottom: 12px;">{form.error}</p>{/if}

		{#if data.invoices.length === 0}
			<EmptyState message="No invoices generated yet." />
		{:else}
			<div class="card invoice-list">
				{#each data.invoices as inv (inv.id)}
					<InvoiceRow invoice={inv} allowMarkPaid />
				{/each}
			</div>
		{/if}
	</div>
</div>

<style>
	.field-grid {
		display: grid;
		grid-template-columns: repeat(auto-fit, minmax(200px, 1fr));
		gap: 12px;
	}

	.location-line {
		display: flex;
		align-items: center;
		gap: 4px;
	}

	.map-link {
		color: var(--primary-dark);
		text-decoration: none;
		margin-left: 4px;
	}

	.map-link:hover {
		text-decoration: underline;
	}

	.cred-row {
		display: flex;
		align-items: center;
		gap: 10px;
		padding: 6px 0;
	}

	.cred-label {
		font-size: 12px;
		color: var(--muted);
		width: 100px;
		flex: 0 0 auto;
	}

	.cred-value {
		font-size: 13px;
		background: var(--surface-2);
		padding: 3px 8px;
		border-radius: var(--radius-sm);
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
		margin-right: 4px;
	}

	.card-header {
		gap: 8px;
		justify-content: flex-start;
	}

	.save-ok {
		color: var(--success);
	}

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

	.generate-row {
		display: flex;
		gap: 10px;
		align-items: end;
		margin-bottom: 16px;
		flex-wrap: wrap;
	}

	.invoice-actions {
		display: flex;
		gap: 6px;
	}
</style>
