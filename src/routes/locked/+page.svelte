<script lang="ts">
	import type { PageData } from './$types';

	let { data }: { data: PageData } = $props();
</script>

<svelte:head>
	<title>Account suspended - SessionPilot OPS</title>
</svelte:head>

<div class="locked-wrap">
	<div class="card locked-card">
		<div class="card-body">
			<h1 class="page-title" style="margin-bottom: 8px;">{data.restaurantName} is temporarily suspended</h1>
			<p class="page-sub" style="margin-bottom: 16px;">
				SessionPilot has locked this account. Please contact SessionPilot to resolve this before continuing.
			</p>
			{#if data.lockedReason}
				<div class="badge danger" style="margin-bottom: 16px;">{data.lockedReason}</div>
			{/if}
			<form method="POST" action="/logout">
				<button class="btn btn-primary" type="submit">Log out</button>
			</form>
		</div>
	</div>
</div>

<style>
	.locked-wrap {
		min-height: 100dvh;
		display: flex;
		align-items: center;
		justify-content: center;
		padding: 20px;
		background: var(--bg);
	}

	.locked-card {
		width: min(480px, 100%);
	}
</style>
