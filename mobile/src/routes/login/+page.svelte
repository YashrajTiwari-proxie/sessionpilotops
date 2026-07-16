<script lang="ts">
	import { goto } from '$app/navigation';
	import { auth } from '$lib/auth.svelte';
	import ConnectivityBadge from '$lib/components/ConnectivityBadge.svelte';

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

<div class="auth-form-panel">
	<div class="auth-card">
		<div class="auth-brand">
			<img src="/branding/logo-dark.png" alt="SessionPilot OPS" class="auth-brand-logo" />
			<ConnectivityBadge />
		</div>

		<h1 class="page-title" style="margin-bottom: 4px;">Log in</h1>
		<p style="font-size: 12px; color: var(--muted); margin-bottom: 18px;">
			Owners and managers: use your work email. Employees: use the employee ID you were given.
		</p>

		<form onsubmit={handleSubmit}>
			{#if error}<p class="field-error" style="margin-bottom: 13px;">{error}</p>{/if}

			<div class="field">
				<label class="field-label" for="identifier">Email or employee ID</label>
				<input class="field-input" type="text" id="identifier" bind:value={identifier} required autocomplete="username" />
			</div>

			<div class="field">
				<label class="field-label" for="password">Password</label>
				<input class="field-input" type="password" id="password" bind:value={password} required autocomplete="current-password" />
			</div>

			<button class="btn btn-primary full-width" style="margin-top: 16px;" type="submit" disabled={submitting}>
				{submitting ? 'Logging in…' : 'Log in'}
			</button>
		</form>
	</div>
</div>

<style>
	.auth-form-panel {
		min-height: 100dvh;
		display: flex;
		align-items: center;
		justify-content: center;
		padding: max(20px, env(safe-area-inset-top)) max(20px, env(safe-area-inset-right)) max(20px, env(safe-area-inset-bottom))
			max(20px, env(safe-area-inset-left));
		box-sizing: border-box;
		background:
			radial-gradient(700px 400px at 100% -10%, var(--primary-soft) 0%, transparent 60%),
			var(--bg);
	}

	.auth-card {
		width: 100%;
		max-width: 410px;
		background: var(--surface);
		border-radius: var(--radius);
		border: 1px solid var(--border-2);
		box-shadow: var(--shadow-md);
		padding: 28px 24px;
		animation: slideUp var(--dur) var(--ease);
	}

	.auth-brand {
		display: flex;
		align-items: center;
		gap: 8px;
		margin-bottom: 24px;
	}

	.auth-brand-logo {
		height: 22px;
		width: auto;
	}
</style>
