<script lang="ts">
	import { enhance } from '$app/forms';
	import type { ActionData } from './$types';

	let { form }: { form: ActionData } = $props();
	let loading = $state(false);
</script>

<svelte:head>
	<title>Create account - SessionPilot OPS</title>
</svelte:head>

<h1 class="page-title" style="margin-bottom: 4px;">Create your restaurant account</h1>
<p style="font-size: 12px; color: var(--muted); margin-bottom: 18px;">
	This creates a new restaurant with you as its owner. Invite managers and employees afterwards.
</p>

{#if form?.success}
	<p class="field-hint" style="margin-bottom: 8px;">
		Account created - relay this password to yourself now, it won't be shown again.
	</p>
	<div class="cred-row" style="margin-bottom: 16px;">
		<span class="cred-label">Password</span>
		<code class="cred-value">{form.tempPassword}</code>
	</div>
	<a class="btn btn-primary full-width" href="/login">Go to login</a>
{:else}
	<form
		method="POST"
		use:enhance={() => {
			loading = true;
			return async ({ update }) => {
				await update();
				loading = false;
			};
		}}
	>
		{#if form?.error}
			<p class="field-error" style="margin-bottom: 13px;">{form.error}</p>
		{/if}

		<div class="field">
			<label class="field-label" for="restaurantName">Restaurant name</label>
			<input class="field-input" id="restaurantName" name="restaurantName" value={form?.restaurantName ?? ''} required />
		</div>

		<div class="field">
			<label class="field-label" for="fullName">Your full name</label>
			<input class="field-input" id="fullName" name="fullName" value={form?.fullName ?? ''} required />
		</div>

		<div class="field">
			<label class="field-label" for="email">Email</label>
			<input class="field-input" type="email" id="email" name="email" value={form?.email ?? ''} required autocomplete="email" />
			<span class="field-hint">Used as your login - you'll get a one-time password on the next screen, no email is sent.</span>
		</div>

		<button class="btn btn-primary full-width" style="margin-top: 16px;" type="submit" disabled={loading}>
			{loading ? 'Creating…' : 'Create account'}
		</button>
	</form>

	<p style="margin-top: 14px; font-size: 12px; color: var(--muted);">
		Already have an account? <a href="/login" style="color: var(--primary-dark); font-weight: 500;">Log in</a>
	</p>
{/if}

<style>
	.cred-row {
		display: flex;
		align-items: center;
		gap: 10px;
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
	}
</style>
