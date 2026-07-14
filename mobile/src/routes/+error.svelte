<script lang="ts">
	import { page } from '$app/state';
	import { goto } from '$app/navigation';
</script>

<div class="screen">
	<h1>Not available on mobile yet</h1>
	<p class="muted">
		{page.status === 404
			? "This screen hasn't been built for the mobile app yet - it's available on the desktop site."
			: 'Something went wrong loading this screen.'}
	</p>
	<button class="btn" onclick={() => goto('/dashboard')}>Back to Dashboard</button>
</div>

<style>
	.screen {
		min-height: 100dvh;
		display: flex;
		flex-direction: column;
		align-items: center;
		justify-content: center;
		gap: 16px;
		padding: max(24px, env(safe-area-inset-top)) max(24px, env(safe-area-inset-right)) max(24px, env(safe-area-inset-bottom)) max(24px, env(safe-area-inset-left));
		box-sizing: border-box;
		text-align: center;
	}

	h1 {
		font-size: 18px;
		margin: 0;
	}

	.muted {
		color: var(--muted-2, #888);
		font-size: 14px;
		margin: 0;
		max-width: 320px;
	}

	.btn {
		padding: 12px 20px;
		border-radius: var(--radius-sm, 8px);
		border: none;
		background: var(--primary, #111);
		color: #fff;
		font-size: 14px;
		font-weight: 600;
	}
</style>
