<script lang="ts">
	import { enhance } from '$app/forms';
	import type { ActionData } from './$types';

	let { form }: { form: ActionData } = $props();
	let loading = $state(false);
</script>

<svelte:head>
	<title>Set new password - SessionPilot OPS</title>
</svelte:head>

<h1 class="page-title" style="margin-bottom: 4px;">Set a new password</h1>
<p style="font-size: 12px; color: var(--muted); margin-bottom: 18px;">Choose a new password for your account.</p>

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
		<label class="field-label" for="password">New password</label>
		<input class="field-input" type="password" id="password" name="password" required autocomplete="new-password" />
		<span class="field-hint">At least 8 characters.</span>
	</div>

	<button class="btn btn-primary full-width" style="margin-top: 16px;" type="submit" disabled={loading}>
		{loading ? 'Saving…' : 'Save password'}
	</button>
</form>
