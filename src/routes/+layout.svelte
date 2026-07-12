<script lang="ts">
	import '$lib/styles/tokens.css';

	let { children } = $props();
</script>

<svelte:head>
	<link rel="icon" href="/branding/icon-dark.svg" />
	<title>SessionPilot OPS</title>
</svelte:head>

{@render children()}
