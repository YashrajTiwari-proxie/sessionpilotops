<script lang="ts">
	import { goto } from '$app/navigation';
	import { auth } from '$lib/auth.svelte';
	import { filterByFeatures } from '$shared/nav';

	const MORE_ITEMS = [
		{ href: '/attendance', label: 'Attendance', featureKey: 'attendance' },
		{ href: '/food-safety', label: 'Food Safety', featureKey: 'food_safety' },
		{ href: '/incidents', label: 'Report an Incident', featureKey: 'incidents' },
		{ href: '/training', label: 'Training', featureKey: 'training' }
	];

	let profile = $derived(auth.bootstrap?.profile ?? null);
	let moreItems = $derived(filterByFeatures(MORE_ITEMS, auth.bootstrap?.featureFlags));

	async function handleLogout() {
		await auth.logout();
		goto('/login');
	}
</script>

<div class="screen">
	<h1>You</h1>

	<section class="card">
		<p><strong>{profile?.full_name ?? auth.user?.email ?? 'Account'}</strong></p>
		{#if profile?.employee_code}<p class="muted">Employee ID: {profile.employee_code}</p>{/if}
		{#if profile?.role}<p class="muted">Role: {profile.role}</p>{/if}
	</section>

	{#if moreItems.length > 0}
		<section>
			<h2>More</h2>
			<ul class="list">
				{#each moreItems as item (item.href)}
					<li><a class="card row" href={item.href}>{item.label}</a></li>
				{/each}
			</ul>
		</section>
	{/if}

	<button class="btn" onclick={handleLogout}>Log out</button>
</div>

<style>
	.screen {
		display: flex;
		flex-direction: column;
		gap: 20px;
	}

	h1 {
		font-size: 20px;
		margin: 0;
	}

	h2 {
		font-size: 14px;
		margin: 0 0 8px;
		color: var(--text-2, #444);
	}

	.list {
		list-style: none;
		margin: 0;
		padding: 0;
		display: flex;
		flex-direction: column;
		gap: 8px;
	}

	.card {
		background: var(--surface, #fff);
		border: 1px solid var(--border, #eee);
		border-radius: var(--radius-sm, 10px);
		padding: 14px;
	}

	.card.row {
		display: block;
		text-decoration: none;
		color: var(--text, #111);
		font-weight: 500;
		font-size: 14px;
	}

	.muted {
		color: var(--muted-2, #888);
		font-size: 13px;
		margin: 4px 0 0;
	}

	.btn {
		padding: 12px;
		border-radius: var(--radius-sm, 8px);
		border: none;
		background: var(--surface-2, #f2f2f2);
		color: var(--danger, #c0392b);
		font-size: 14px;
		font-weight: 600;
	}
</style>
