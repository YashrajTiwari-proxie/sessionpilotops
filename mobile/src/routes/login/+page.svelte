<script lang="ts">
	import { goto } from '$app/navigation';
	import { auth } from '$lib/auth.svelte';

	let identifier = $state('');
	let password = $state('');
	let error = $state<string | null>(null);
	let submitting = $state(false);

	async function handleSubmit(event: SubmitEvent) {
		event.preventDefault();
		error = null;
		submitting = true;
		try {
			await auth.login(identifier, password);
			goto('/dashboard');
		} catch (err) {
			error = err instanceof Error ? err.message : 'Something went wrong.';
		} finally {
			submitting = false;
		}
	}
</script>

<div class="login-screen">
	<img src="/branding/logo-dark.png" alt="SessionPilot OPS" class="logo" />

	<form onsubmit={handleSubmit}>
		<label>
			Email or employee ID
			<input type="text" bind:value={identifier} autocomplete="username" required />
		</label>
		<label>
			Password
			<input type="password" bind:value={password} autocomplete="current-password" required />
		</label>

		{#if error}<p class="error">{error}</p>{/if}

		<button type="submit" disabled={submitting}>{submitting ? 'Signing in…' : 'Sign in'}</button>
	</form>
</div>

<style>
	.login-screen {
		min-height: 100dvh;
		display: flex;
		flex-direction: column;
		align-items: center;
		justify-content: center;
		gap: 32px;
		padding: max(24px, env(safe-area-inset-top)) max(24px, env(safe-area-inset-right)) max(24px, env(safe-area-inset-bottom)) max(24px, env(safe-area-inset-left));
		box-sizing: border-box;
		background: var(--bg, #f7f7f8);
	}

	.logo {
		height: 28px;
		width: auto;
	}

	form {
		width: 100%;
		max-width: 340px;
		display: flex;
		flex-direction: column;
		gap: 16px;
	}

	label {
		display: flex;
		flex-direction: column;
		gap: 6px;
		font-size: 13px;
		font-weight: 500;
		color: var(--text-2, #444);
	}

	input {
		padding: 12px 14px;
		border-radius: var(--radius-sm, 8px);
		border: 1px solid var(--border, #ddd);
		font-size: 15px;
		background: var(--surface, #fff);
	}

	button {
		margin-top: 8px;
		padding: 13px;
		border-radius: var(--radius-sm, 8px);
		border: none;
		background: var(--primary, #111);
		color: #fff;
		font-size: 15px;
		font-weight: 600;
	}

	button:disabled {
		opacity: 0.6;
	}

	.error {
		color: var(--danger, #c0392b);
		font-size: 13px;
		margin: 0;
	}
</style>
