<script lang="ts">
	import { connectivity } from '$lib/connectivity.svelte';
</script>

<!-- Placed next to the SessionPilot logo (header + login screen) rather than
	a full-width banner - small, unobtrusive, but still visible everywhere the
	logo already draws the eye. -->
{#if !connectivity.online}
	<span class="connectivity-badge" role="status" aria-label="No internet connection" title="No internet connection">
		<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round">
			<line x1="1" y1="1" x2="23" y2="23" />
			<path d="M16.72 11.06A10.94 10.94 0 0 1 19 12.55" />
			<path d="M5 12.55a10.94 10.94 0 0 1 5.17-2.39" />
			<path d="M10.71 5.05A16 16 0 0 1 22.58 9" />
			<path d="M1.42 9a15.91 15.91 0 0 1 4.7-2.88" />
			<path d="M8.53 16.11a6 6 0 0 1 6.95 0" />
			<line x1="12" y1="20.01" x2="12" y2="20" />
		</svg>
	</span>
{/if}

<style>
	.connectivity-badge {
		display: inline-flex;
		align-items: center;
		justify-content: center;
		color: var(--danger);
		flex: 0 0 auto;
	}
</style>
