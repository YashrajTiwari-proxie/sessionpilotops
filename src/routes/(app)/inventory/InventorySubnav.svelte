<script lang="ts">
	import { page } from '$app/state';

	let { pendingRequests = 0, showWaste = true }: { pendingRequests?: number; showWaste?: boolean } = $props();

	function isActive(href: string) {
		return page.url.pathname === href;
	}
</script>

<div class="tab-bar">
	<a href="/inventory" class="tab-btn" class:active={isActive('/inventory')}>Stock</a>
	<a href="/inventory/requests" class="tab-btn" class:active={isActive('/inventory/requests')}>
		Requests
		{#if pendingRequests > 0}<span class="tab-count">{pendingRequests}</span>{/if}
	</a>
	{#if showWaste}
		<a href="/inventory/waste" class="tab-btn" class:active={isActive('/inventory/waste')}>Waste</a>
	{/if}
</div>

<style>
	.tab-bar {
		display: flex;
		gap: 4px;
		border-bottom: 1px solid var(--border-2);
		margin-bottom: 16px;
		overflow-x: auto;
	}

	.tab-btn {
		display: flex;
		align-items: center;
		gap: 6px;
		text-decoration: none;
		border-bottom: 2px solid transparent;
		padding: 8px 4px 10px;
		margin-right: 18px;
		font-size: 13px;
		font-weight: 500;
		color: var(--muted);
		white-space: nowrap;
		touch-action: manipulation;
		transition: color var(--dur) var(--ease), border-color var(--dur) var(--ease);
	}

	.tab-btn:hover {
		color: var(--text);
	}

	.tab-btn.active {
		color: var(--primary-dark);
		border-bottom-color: var(--primary-dark);
	}

	.tab-count {
		font-size: 10.5px;
		font-weight: 700;
		color: var(--muted-2);
		background: var(--surface-2);
		border-radius: 999px;
		padding: 1px 6px;
	}
</style>
