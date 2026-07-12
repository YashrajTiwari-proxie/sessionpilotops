<script lang="ts">
	import EmptyState from '$lib/components/EmptyState.svelte';
</script>

<svelte:head>
	<title>Team Chat - SessionPilot OPS</title>
</svelte:head>

<div style="position: relative; min-height: 300px; flex: 1;">
	<EmptyState message="Select a conversation to start chatting." />
</div>
