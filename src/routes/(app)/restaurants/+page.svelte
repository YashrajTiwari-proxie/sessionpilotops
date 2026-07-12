<script lang="ts">
	import { enhance } from '$app/forms';
	import EmptyState from '$lib/components/EmptyState.svelte';
	import Modal from '$lib/components/Modal.svelte';
	import type { ActionData, PageData } from './$types';

	import { page } from '$app/state';

	let { data, form }: { data: PageData; form: ActionData } = $props();

	let addingAreaFor = $state<string | null>(null);
	let copiedFor = $state<string | null>(null);
	let showAddBranch = $state(false);
	let showHoursFor = $state<string | null>(null);
	let showAddHoliday = $state(false);
	let editingLocationFor = $state<string | null>(null);
	let locateError = $state('');
	let locating = $state(false);

	function useCurrentLocation(latInputId: string, lngInputId: string) {
		if (!navigator.geolocation) {
			locateError = 'Your browser does not support location access.';
			return;
		}
		locating = true;
		locateError = '';
		navigator.geolocation.getCurrentPosition(
			(pos) => {
				locating = false;
				const latInput = document.getElementById(latInputId) as HTMLInputElement | null;
				const lngInput = document.getElementById(lngInputId) as HTMLInputElement | null;
				if (latInput) latInput.value = String(pos.coords.latitude);
				if (lngInput) lngInput.value = String(pos.coords.longitude);
			},
			() => {
				locating = false;
				locateError = 'Could not get your location. Enter it manually instead.';
			}
		);
	}

	const HOLIDAY_TYPE_LABELS: Record<string, string> = {
		closed: 'Closed all day',
		half_day: 'Half day',
		custom_hours: 'Custom hours'
	};

	let holidayType = $state('closed');

	function kioskUrl(token: string) {
		return `${page.url.origin}/kiosk/${token}`;
	}

	async function copyKioskLink(branchId: string, token: string) {
		await navigator.clipboard.writeText(kioskUrl(token));
		copiedFor = branchId;
		setTimeout(() => (copiedFor = null), 2000);
	}

	function initialsOf(name: string) {
		return name
			.split(' ')
			.map((p) => p[0])
			.filter(Boolean)
			.slice(0, 2)
			.join('')
			.toUpperCase();
	}

	function branchNameById(id: string | null) {
		if (!id) return 'All branches';
		return data.branches.find((b) => b.id === id)?.name ?? 'Unknown branch';
	}
</script>

{#snippet orgNode(person: { id: string; full_name: string; avatar_url: string | null }, roleLabel: string, extraClass = '')}
	<a href={`/employees/${person.id}`} class="org-node {extraClass}">
		{#if person.avatar_url}
			<img src={person.avatar_url} alt={person.full_name} class="avatar" style="width: 32px; height: 32px; object-fit: cover;" />
		{:else}
			<span class="avatar" style="width: 32px; height: 32px; font-size: 11px;">{initialsOf(person.full_name)}</span>
		{/if}
		<div class="org-node-text">
			<span class="org-node-name">{person.full_name}</span>
			<span class="org-node-role">{roleLabel}</span>
		</div>
	</a>
{/snippet}

<svelte:head>
	<title>Restaurants - SessionPilot OPS</title>
</svelte:head>

<div class="page-header">
	<div>
		<h1 class="page-title">Restaurant & Branches</h1>
		<p class="page-sub">Set up your locations and the areas inside them.</p>
	</div>
</div>

{#if form?.error}
	<p class={form && 'limitReached' in form && form.limitReached ? 'limit-banner' : 'field-error'} style="margin-bottom: 14px;">{form.error}</p>
{/if}

{#if data.restaurant}
	<div class="card" style="margin-bottom: 20px;">
		<div class="card-header"><span class="card-title">Restaurant</span></div>
		<div class="card-body">
			<form method="POST" action="?/renameRestaurant" use:enhance>
				<input type="hidden" name="id" value={data.restaurant.id} />
				<div class="field" style="max-width: 340px;">
					<label class="field-label" for="name">Name</label>
					<input class="field-input" id="name" name="name" value={data.restaurant.name} required />
				</div>
				<button class="btn btn-primary" style="margin-top: 10px;" type="submit">Save</button>
			</form>
		</div>
	</div>

	<p class="section-label" style="margin-bottom: 8px;">Organization Chart</p>
	<div class="card" style="margin-bottom: 20px;">
		<div class="card-body">
			{#if data.orgChart.owners.length === 0 && data.orgChart.opsManagers.length === 0 && data.orgChart.branches.every((b) => b.managers.length === 0 && b.supervisors.length === 0 && b.employees.length === 0)}
				<EmptyState message="No team members yet - invite employees to see the org chart." />
			{:else}
				<div class="org-chart">
					<div class="org-level">
						{#each data.orgChart.owners as owner (owner.id)}
							{@render orgNode(owner, 'Owner', 'owner')}
						{/each}
					</div>

					{#if data.orgChart.opsManagers.length > 0}
						<div class="org-connector"></div>
						<div class="org-level">
							{#each data.orgChart.opsManagers as m (m.id)}
								{@render orgNode(m, 'Ops Manager')}
							{/each}
						</div>
					{/if}

					{#if data.orgChart.branches.length > 0}
						<div class="org-connector"></div>
						<div class="org-branches">
							{#each data.orgChart.branches as branch (branch.id)}
								<div class="org-branch-col">
									<p class="org-branch-name">{branch.name}</p>
									{#if branch.managers.length > 0}
										<div class="org-level tight">
											{#each branch.managers as m (m.id)}
												{@render orgNode(m, 'Manager')}
											{/each}
										</div>
									{/if}
									{#if branch.supervisors.length > 0}
										<div class="org-connector small"></div>
										<div class="org-level tight">
											{#each branch.supervisors as s (s.id)}
												{@render orgNode(s, 'Supervisor')}
											{/each}
										</div>
									{/if}
									{#if branch.employees.length > 0}
										<div class="org-connector small"></div>
										<div class="org-employees">
											{#each branch.employees as e (e.id)}
												<a href={`/employees/${e.id}`} class="org-chip" title={e.full_name}>
													{#if e.avatar_url}
														<img src={e.avatar_url} alt={e.full_name} class="avatar" style="width: 18px; height: 18px; object-fit: cover;" />
													{:else}
														<span class="avatar" style="width: 18px; height: 18px; font-size: 8px;">{initialsOf(e.full_name)}</span>
													{/if}
													{e.full_name}
												</a>
											{/each}
										</div>
									{/if}
									{#if branch.managers.length === 0 && branch.supervisors.length === 0 && branch.employees.length === 0}
										<p class="field-hint">No one assigned yet.</p>
									{/if}
								</div>
							{/each}
						</div>
					{/if}

					{#if data.orgChart.unassigned.length > 0}
						<p class="section-label" style="margin: 16px 0 6px;">Unassigned</p>
						<div class="org-employees">
							{#each data.orgChart.unassigned as p (p.id)}
								<a href={`/employees/${p.id}`} class="org-chip" title={p.full_name}>
									{#if p.avatar_url}
										<img src={p.avatar_url} alt={p.full_name} class="avatar" style="width: 18px; height: 18px; object-fit: cover;" />
									{:else}
										<span class="avatar" style="width: 18px; height: 18px; font-size: 8px;">{initialsOf(p.full_name)}</span>
									{/if}
									{p.full_name} · {p.role.replace('_', ' ')}
								</a>
							{/each}
						</div>
					{/if}
				</div>
			{/if}
		</div>
	</div>

	<Modal open={showAddBranch} title="Add Branch" onClose={() => (showAddBranch = false)}>
		<form
			method="POST"
			action="?/createBranch"
			use:enhance={() => {
				return async ({ update }) => {
					await update();
					showAddBranch = false;
				};
			}}
		>
			<div class="field">
				<label class="field-label" for="branchName">Branch name</label>
				<input class="field-input" id="branchName" name="name" required />
			</div>
			<div class="field">
				<label class="field-label" for="branchAddress">Address</label>
				<input class="field-input" id="branchAddress" name="address" />
			</div>
			<button class="btn btn-primary" style="margin-top: 10px;" type="submit">Add branch</button>
		</form>
	</Modal>

	<div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 8px;">
		<p class="section-label">Branches</p>
		<button class="btn btn-primary" onclick={() => (showAddBranch = true)}>+ Add branch</button>
	</div>
	{#if data.branches.length === 0}
		<div class="card" style="min-height: 100px; position: relative;">
			<EmptyState message="No branches yet. Add your first branch above." />
		</div>
	{:else}
		<div style="display: flex; flex-direction: column; gap: 10px;">
			{#each data.branches as branch (branch.id)}
				<div class="card">
					<div class="card-header">
						<span class="card-title">{branch.name}</span>
						<form method="POST" action="?/deleteBranch" use:enhance>
							<input type="hidden" name="id" value={branch.id} />
							<button class="btn btn-ghost icon-btn" title="Delete branch" type="submit">
								<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
									<path d="M3 6h18M8 6V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2m3 0v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6h14z" />
								</svg>
							</button>
						</form>
					</div>
					<div class="card-body">
						{#if branch.address}<p style="font-size: 12px; color: var(--muted); margin-bottom: 8px;">{branch.address}</p>{/if}

						{#if editingLocationFor === branch.id}
							<form
								method="POST"
								action="?/updateLocation"
								use:enhance={() => {
									return async ({ update }) => {
										await update();
										editingLocationFor = null;
									};
								}}
								style="display: flex; gap: 6px; align-items: flex-end; flex-wrap: wrap; margin-bottom: 8px;"
							>
								<input type="hidden" name="id" value={branch.id} />
								<div class="field" style="margin-top: 0;">
									<label class="field-label" for={`lat-${branch.id}`}>Latitude</label>
									<input class="field-input" style="width: 120px;" type="number" step="0.000001" id={`lat-${branch.id}`} name="lat" value={branch.gps_lat ?? ''} required />
								</div>
								<div class="field" style="margin-top: 0;">
									<label class="field-label" for={`lng-${branch.id}`}>Longitude</label>
									<input class="field-input" style="width: 120px;" type="number" step="0.000001" id={`lng-${branch.id}`} name="lng" value={branch.gps_lng ?? ''} required />
								</div>
								<button
									class="btn btn-ghost"
									type="button"
									disabled={locating}
									onclick={() => useCurrentLocation(`lat-${branch.id}`, `lng-${branch.id}`)}
								>
									{locating ? 'Locating…' : 'Use my location'}
								</button>
								<button class="btn btn-primary" type="submit">Save</button>
								<button class="btn btn-ghost" type="button" onclick={() => (editingLocationFor = null)}>Cancel</button>
							</form>
							{#if locateError}<p class="field-error" style="margin-bottom: 8px;">{locateError}</p>{/if}
						{:else}
							<div style="display: flex; align-items: center; gap: 8px; margin-bottom: 8px; font-size: 12px; color: var(--muted);">
								{#if branch.gps_lat != null && branch.gps_lng != null}
									<span>📍 {branch.gps_lat.toFixed(5)}, {branch.gps_lng.toFixed(5)}</span>
								{:else}
									<span>No map location set</span>
								{/if}
								<button class="btn btn-ghost" style="height: 24px; padding: 0 8px; font-size: 11px;" onclick={() => (editingLocationFor = branch.id)}>
									{branch.gps_lat != null ? 'Edit' : 'Set location'}
								</button>
							</div>
						{/if}

						<div style="display: flex; flex-wrap: wrap; gap: 6px; margin-bottom: 8px;">
							{#each branch.branch_areas ?? [] as area}
								<span class="badge muted">{area.name} · {area.type}</span>
							{/each}
						</div>

						<div class="kiosk-link-box">
							<div style="min-width: 0; flex: 1;">
								<p class="panel-label" style="margin-bottom: 3px;">Time clock kiosk link</p>
								<p class="kiosk-url">{kioskUrl(branch.kiosk_token)}</p>
								<p class="field-hint" style="margin-top: 3px;">
									{#if branch.checkin_method === 'qr'}
										Open this on a tablet by the door — employees scan the rotating QR code with their phone to clock in and out.
									{:else}
										Open this on a tablet by the door — employees clock in and out with their personal code.
									{/if}
								</p>
							</div>
							<div style="display: flex; gap: 6px; flex: 0 0 auto;">
								<button class="btn btn-ghost" type="button" onclick={() => copyKioskLink(branch.id, branch.kiosk_token)}>
									{copiedFor === branch.id ? 'Copied!' : 'Copy link'}
								</button>
								<form method="POST" action="?/regenerateKioskToken" use:enhance>
									<input type="hidden" name="id" value={branch.id} />
									<button class="btn btn-ghost" title="Invalidates the old link" type="submit">Reset</button>
								</form>
							</div>
						</div>

						<form method="POST" action="?/updateCheckinMethod" use:enhance class="checkin-method-row">
							<input type="hidden" name="id" value={branch.id} />
							<span class="field-label" style="margin: 0;">Check-in method</span>
							<label class="method-option">
								<input type="radio" name="checkinMethod" value="pin" checked={branch.checkin_method !== 'qr'} onchange={(e) => e.currentTarget.form?.requestSubmit()} />
								PIN
							</label>
							<label class="method-option">
								<input type="radio" name="checkinMethod" value="qr" checked={branch.checkin_method === 'qr'} onchange={(e) => e.currentTarget.form?.requestSubmit()} />
								QR code
							</label>
						</form>

						{#if addingAreaFor === branch.id}
							<form
								method="POST"
								action="?/addArea"
								use:enhance={() => {
									return async ({ update }) => {
										await update();
										addingAreaFor = null;
									};
								}}
								style="display: flex; gap: 6px; align-items: flex-end; margin-bottom: 10px;"
							>
								<input type="hidden" name="branchId" value={branch.id} />
								<div class="field" style="flex: 1;">
									<label class="field-label" for={`area-name-${branch.id}`}>Area name</label>
									<input class="field-input" id={`area-name-${branch.id}`} name="name" required />
								</div>
								<div class="field">
									<label class="field-label" for={`area-type-${branch.id}`}>Type</label>
									<select class="field-select" id={`area-type-${branch.id}`} name="type">
										<option value="kitchen">Kitchen</option>
										<option value="storage">Storage</option>
										<option value="dining">Dining</option>
										<option value="bar">Bar</option>
									</select>
								</div>
								<button class="btn btn-primary" type="submit">Add</button>
								<button class="btn btn-ghost" type="button" onclick={() => (addingAreaFor = null)}>Cancel</button>
							</form>
						{:else}
							<div style="display: flex; gap: 6px; margin-bottom: 10px;">
								<button class="btn btn-ghost" onclick={() => (addingAreaFor = branch.id)}>+ Add area</button>
								<button class="btn btn-ghost" onclick={() => (showHoursFor = showHoursFor === branch.id ? null : branch.id)}>
									{showHoursFor === branch.id ? 'Hide hours' : 'Operating hours'}
								</button>
							</div>
						{/if}

						{#if showHoursFor === branch.id}
							<form
								method="POST"
								action="?/saveHours"
								use:enhance
								class="hours-form"
							>
								<input type="hidden" name="branchId" value={branch.id} />
								{#each data.hoursByBranch[branch.id] as day (day.day_of_week)}
									<div class="hours-row">
										<span class="hours-day">{day.dayName}</span>
										<label class="hours-closed-toggle">
											<input type="checkbox" name={`closed_${day.day_of_week}`} checked={day.is_closed} />
											Closed
										</label>
										<input class="field-input hours-time" type="time" name={`open_${day.day_of_week}`} value={day.open_time?.slice(0, 5)} />
										<span class="hours-sep">to</span>
										<input class="field-input hours-time" type="time" name={`close_${day.day_of_week}`} value={day.close_time?.slice(0, 5)} />
									</div>
								{/each}
								<button class="btn btn-primary" style="margin-top: 8px;" type="submit">Save hours</button>
							</form>
						{/if}
					</div>
				</div>
			{/each}
		</div>
	{/if}

	<div style="display: flex; justify-content: space-between; align-items: center; margin: 20px 0 8px;">
		<p class="section-label">Holidays</p>
		<button class="btn btn-primary" onclick={() => (showAddHoliday = true)}>+ Add holiday</button>
	</div>

	<Modal open={showAddHoliday} title="Add Holiday" onClose={() => (showAddHoliday = false)}>
		<form
			method="POST"
			action="?/addHoliday"
			use:enhance={() => {
				return async ({ update }) => {
					await update();
					showAddHoliday = false;
					holidayType = 'closed';
				};
			}}
		>
			<div style="display: flex; gap: 10px;">
				<div class="field" style="flex: 1;">
					<label class="field-label" for="holidayDate">Date</label>
					<input class="field-input" type="date" id="holidayDate" name="date" required />
				</div>
				<div class="field" style="flex: 1;">
					<label class="field-label" for="holidayName">Name</label>
					<input class="field-input" id="holidayName" name="name" placeholder="e.g. Christmas Day" required />
				</div>
			</div>
			<div class="field">
				<label class="field-label" for="holidayBranch">Applies to</label>
				<select class="field-select" id="holidayBranch" name="branchId">
					<option value="">All branches</option>
					{#each data.branches as b}
						<option value={b.id}>{b.name}</option>
					{/each}
				</select>
			</div>
			<div class="field">
				<label class="field-label" for="holidayType">Type</label>
				<select class="field-select" id="holidayType" name="type" bind:value={holidayType}>
					<option value="closed">Closed all day</option>
					<option value="half_day">Half day</option>
					<option value="custom_hours">Custom hours</option>
				</select>
			</div>
			{#if holidayType === 'custom_hours'}
				<div style="display: flex; gap: 10px;">
					<div class="field" style="flex: 1;">
						<label class="field-label" for="customOpenTime">Opens</label>
						<input class="field-input" type="time" id="customOpenTime" name="customOpenTime" />
					</div>
					<div class="field" style="flex: 1;">
						<label class="field-label" for="customCloseTime">Closes</label>
						<input class="field-input" type="time" id="customCloseTime" name="customCloseTime" />
					</div>
				</div>
			{/if}
			<button class="btn btn-primary" style="margin-top: 10px;" type="submit">Add holiday</button>
		</form>
	</Modal>

	{#if data.holidays.length === 0}
		<div class="card" style="min-height: 80px; position: relative;">
			<EmptyState message="No holidays added yet." />
		</div>
	{:else}
		<div style="display: flex; flex-direction: column; gap: 6px;">
			{#each data.holidays as holiday (holiday.id)}
				<div class="card">
					<div class="card-body" style="display: flex; justify-content: space-between; align-items: center; flex-wrap: wrap; gap: 8px;">
						<div>
							<p style="font-size: 13px; font-weight: 500;">
								{holiday.name}
								<span class="badge muted" style="margin-left: 6px;">{HOLIDAY_TYPE_LABELS[holiday.type]}</span>
							</p>
							<p style="font-size: 11px; color: var(--muted); margin-top: 2px;">
								{new Date(`${holiday.date}T00:00:00`).toLocaleDateString(undefined, { weekday: 'long', month: 'short', day: 'numeric', year: 'numeric' })}
								· {branchNameById(holiday.branch_id)}
								{#if holiday.type === 'custom_hours' && holiday.custom_open_time}
									· {holiday.custom_open_time.slice(0, 5)}-{holiday.custom_close_time?.slice(0, 5)}
								{/if}
							</p>
						</div>
						<form method="POST" action="?/deleteHoliday" use:enhance>
							<input type="hidden" name="id" value={holiday.id} />
							<button class="btn btn-ghost icon-btn" title="Delete" type="submit">
								<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
									<path d="M3 6h18M8 6V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2m3 0v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6h14z" />
								</svg>
							</button>
						</form>
					</div>
				</div>
			{/each}
		</div>
	{/if}
{:else}
	<EmptyState message="No restaurant found for your account." />
{/if}

<style>
	.kiosk-link-box {
		display: flex;
		align-items: flex-start;
		justify-content: space-between;
		gap: 10px;
		flex-wrap: wrap;
		background: var(--surface-2);
		border: 1px solid var(--border-2);
		border-radius: var(--radius-sm);
		padding: 10px 12px;
		margin-bottom: 10px;
	}

	.kiosk-url {
		font-size: 12px;
		font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
		color: var(--primary-dark);
		word-break: break-all;
	}

	.checkin-method-row {
		display: flex;
		align-items: center;
		gap: 14px;
		margin-bottom: 10px;
	}

	.method-option {
		display: flex;
		align-items: center;
		gap: 5px;
		font-size: 12.5px;
		color: var(--text-2);
		cursor: pointer;
	}

	.method-option input {
		accent-color: var(--primary-dark);
	}

	/* ---------- Org chart ---------- */

	.org-chart {
		display: flex;
		flex-direction: column;
		align-items: center;
		overflow-x: auto;
		padding: 4px;
	}

	.org-level {
		display: flex;
		gap: 12px;
		flex-wrap: wrap;
		justify-content: center;
	}

	.org-level.tight {
		gap: 8px;
	}

	.org-connector {
		width: 1px;
		height: 20px;
		background: var(--border);
	}

	.org-connector.small {
		height: 12px;
	}

	.org-node {
		display: flex;
		align-items: center;
		gap: 8px;
		background: var(--surface);
		border: 1px solid var(--border-2);
		border-radius: var(--radius-sm);
		padding: 6px 10px;
		box-shadow: var(--shadow-xs);
		text-decoration: none;
		color: inherit;
		transition: border-color var(--dur) var(--ease);
	}

	.org-node:hover {
		border-color: var(--muted-2);
	}

	.org-node.owner {
		border-color: var(--primary-ring);
		background: var(--primary-soft);
	}

	.org-node-text {
		display: flex;
		flex-direction: column;
		line-height: 1.2;
	}

	.org-node-name {
		font-size: 12.5px;
		font-weight: 600;
		white-space: nowrap;
	}

	.org-node-role {
		font-size: 10px;
		color: var(--muted);
	}

	.org-branches {
		display: flex;
		gap: 28px;
		justify-content: center;
		position: relative;
		padding-top: 20px;
		flex-wrap: wrap;
	}

	.org-branch-col {
		position: relative;
		padding-top: 20px;
		display: flex;
		flex-direction: column;
		align-items: center;
		gap: 8px;
		min-width: 140px;
	}

	.org-branch-col::before {
		content: '';
		position: absolute;
		top: 0;
		left: 50%;
		width: 1px;
		height: 20px;
		background: var(--border);
	}

	.org-branch-name {
		font-size: 12px;
		font-weight: 700;
		color: var(--muted);
		text-transform: uppercase;
		letter-spacing: 0.04em;
	}

	.org-employees {
		display: flex;
		flex-wrap: wrap;
		gap: 6px;
		justify-content: center;
		max-width: 220px;
	}

	.org-chip {
		display: inline-flex;
		align-items: center;
		gap: 5px;
		background: var(--surface-2);
		border: 1px solid var(--border);
		border-radius: 999px;
		padding: 3px 8px 3px 4px;
		font-size: 11px;
		text-decoration: none;
		color: inherit;
		transition: border-color var(--dur) var(--ease);
	}

	.org-chip:hover {
		border-color: var(--muted-2);
	}

	/* ---------- Operating hours ---------- */

	.hours-form {
		background: var(--surface-2);
		border: 1px solid var(--border-2);
		border-radius: var(--radius-sm);
		padding: 12px;
		margin-bottom: 10px;
	}

	.hours-row {
		display: flex;
		align-items: center;
		gap: 10px;
		padding: 5px 0;
		flex-wrap: wrap;
	}

	.hours-day {
		width: 80px;
		font-size: 12.5px;
		font-weight: 500;
		flex: 0 0 auto;
	}

	.hours-closed-toggle {
		display: flex;
		align-items: center;
		gap: 5px;
		font-size: 11.5px;
		color: var(--muted);
		width: 70px;
		flex: 0 0 auto;
		cursor: pointer;
	}

	.hours-time {
		width: 100px;
		height: 28px;
		flex: 0 0 auto;
	}

	.hours-sep {
		font-size: 11px;
		color: var(--muted-2);
	}
</style>
