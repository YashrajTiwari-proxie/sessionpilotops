<script lang="ts">
	let { message }: { message: string } = $props();
</script>

<div class="empty-state">
	<svg width="36" height="36" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round">
		<rect x="3" y="3" width="18" height="18" rx="2" />
		<path d="M8 12h8M12 8v8" />
	</svg>
	<span>{message}</span>
</div>
