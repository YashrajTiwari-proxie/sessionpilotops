<script lang="ts">
	import { enhance } from '$app/forms';
	import type { ActionData } from './$types';

	let { form }: { form: ActionData } = $props();
	let loading = $state(false);
</script>

<svelte:head>
	<title>Log in - SessionPilot OPS</title>
</svelte:head>

<h1 class="page-title" style="margin-bottom: 4px;">Log in</h1>
<p style="font-size: 12px; color: var(--muted); margin-bottom: 18px;">
	Owners and managers: use your work email. Employees: use the employee ID you were given.
</p>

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
		<label class="field-label" for="email">Email or employee ID</label>
		<input class="field-input" type="text" id="email" name="email" value={form?.email ?? ''} required autocomplete="username" />
	</div>

	<div class="field">
		<label class="field-label" for="password">Password</label>
		<input class="field-input" type="password" id="password" name="password" required autocomplete="current-password" />
	</div>

	<button class="btn btn-primary full-width" style="margin-top: 16px;" type="submit" disabled={loading}>
		{loading ? 'Logging in…' : 'Log in'}
	</button>
</form>

<div style="display: flex; justify-content: space-between; margin-top: 14px; font-size: 12px;">
	<a href="/forgot-password" style="color: var(--muted);">Forgot password?</a>
	<a href="/signup" style="color: var(--primary-dark); font-weight: 500;">Create restaurant account</a>
</div>
