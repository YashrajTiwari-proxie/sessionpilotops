<script lang="ts">
	let { children } = $props();
</script>

<div class="auth-shell">
	<div class="auth-image-panel">
		<img src="/branding/login-splash.jpg" alt="" class="auth-splash-img" />
		<div class="auth-image-overlay">
			<img src="/branding/logo-light.png" alt="SessionPilot OPS" class="auth-splash-logo" />
			<p class="auth-splash-tagline">Run every shift by the book — checklists, schedules, and compliance in one place.</p>
		</div>
	</div>

	<div class="auth-form-panel">
		<div class="auth-card">
			<div class="auth-brand">
				<img src="/branding/logo-dark.png" alt="SessionPilot OPS" class="auth-brand-logo" />
			</div>
			{@render children()}
		</div>
	</div>
</div>

<style>
	.auth-shell {
		min-height: 100dvh;
		display: flex;
	}

	.auth-image-panel {
		flex: 1.15;
		position: relative;
		overflow: hidden;
		display: none;
	}

	.auth-splash-img {
		position: absolute;
		inset: 0;
		width: 100%;
		height: 100%;
		object-fit: cover;
	}

	.auth-image-overlay {
		position: absolute;
		inset: 0;
		display: flex;
		flex-direction: column;
		justify-content: flex-end;
		padding: 48px;
		background: linear-gradient(180deg, rgba(10, 12, 8, 0) 40%, rgba(10, 12, 8, 0.75) 100%);
	}

	.auth-splash-logo {
		display: block;
		width: 200px;
		height: 34px;
		object-fit: contain;
		object-position: left center;
		margin-bottom: 18px;
		filter: drop-shadow(0 1px 4px rgba(0, 0, 0, 0.4));
	}

	.auth-splash-tagline {
		font-size: 17px;
		font-weight: 500;
		color: #fff;
		max-width: 420px;
		line-height: 1.5;
		text-shadow: 0 1px 6px rgba(0, 0, 0, 0.35);
	}

	.auth-form-panel {
		flex: 1;
		min-width: 0;
		display: flex;
		align-items: center;
		justify-content: center;
		padding: 20px;
		background:
			radial-gradient(700px 400px at 100% -10%, var(--primary-soft) 0%, transparent 60%),
			var(--bg);
	}

	.auth-card {
		width: min(410px, 100%);
		background: var(--surface);
		border-radius: var(--radius);
		border: 1px solid var(--border-2);
		box-shadow: var(--shadow-md);
		padding: 30px 28px;
		animation: slideUp var(--dur) var(--ease);
	}

	.auth-brand {
		margin-bottom: 24px;
	}

	.auth-brand-logo {
		height: 22px;
		width: auto;
	}

	@media (min-width: 900px) {
		.auth-image-panel {
			display: block;
		}
	}
</style>
