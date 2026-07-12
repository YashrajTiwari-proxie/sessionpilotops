<script lang="ts">
	let {
		open,
		title,
		onClose,
		maxWidth = '480px',
		children
	}: {
		open: boolean;
		title: string;
		onClose: () => void;
		maxWidth?: string;
		children: import('svelte').Snippet;
	} = $props();

	function handleKeydown(e: KeyboardEvent) {
		if (e.key === 'Escape') onClose();
	}
</script>

<svelte:window onkeydown={open ? handleKeydown : undefined} />

{#if open}
	<div class="modal-overlay" onclick={onClose} role="presentation"></div>
	<div class="modal-panel" style={`max-width: ${maxWidth};`} role="dialog" aria-modal="true" aria-label={title}>
		<div class="modal-header">
			<span class="modal-title">{title}</span>
			<button class="btn btn-ghost icon-btn" onclick={onClose} aria-label="Close">
				<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
					<path d="M18 6L6 18M6 6l12 12" />
				</svg>
			</button>
		</div>
		<div class="modal-body">
			{@render children()}
		</div>
	</div>
{/if}

<style>
	.modal-overlay {
		position: fixed;
		inset: 0;
		background: rgba(0, 0, 0, 0.45);
		backdrop-filter: blur(5px);
		z-index: 100;
		animation: fadeIn var(--dur) var(--ease);
	}

	.modal-panel {
		position: fixed;
		top: 50%;
		left: 50%;
		transform: translate(-50%, -50%);
		width: calc(100vw - 32px);
		max-height: calc(100dvh - 64px);
		background: var(--surface);
		border-radius: var(--radius);
		border: 1px solid var(--border-2);
		box-shadow: var(--shadow-md);
		z-index: 101;
		display: flex;
		flex-direction: column;
		animation: slideUp var(--dur) var(--ease);
	}

	.modal-header {
		flex: 0 0 auto;
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: 10px;
		padding: 14px 16px;
		border-bottom: 1px solid var(--border-2);
	}

	.modal-title {
		font-size: 14px;
		font-weight: 700;
	}

	.modal-body {
		flex: 1;
		overflow-y: auto;
		padding: 16px;
	}
</style>
