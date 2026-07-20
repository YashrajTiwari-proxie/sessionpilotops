<script lang="ts">
	import { goto } from '$app/navigation';
	import { auth } from '$lib/auth.svelte';
	import { filterByFeatures } from '$shared/nav';
	import { pushPermission, refreshPushPermissionState, registerAndSyncPushToken } from '$lib/push.svelte';

	// Reflects the OS-level state fresh each time this screen is shown - the
	// user may have flipped it in system Settings since the app last checked,
	// and this is the one place in the app that tells them push is off at all.
	$effect(() => {
		refreshPushPermissionState();
	});

	let requesting = $state(false);

	async function enableNotifications() {
		requesting = true;
		try {
			await registerAndSyncPushToken();
		} finally {
			requesting = false;
		}
	}

	const MORE_ITEMS = [
		{ href: '/announcements', label: 'Announcements', featureKey: 'announcements' },
		{ href: '/attendance', label: 'Attendance', featureKey: 'attendance' },
		{ href: '/food-safety', label: 'Food Safety', featureKey: 'food_safety' },
		{ href: '/incidents', label: 'Report an Incident', featureKey: 'incidents' },
		{ href: '/training', label: 'Training', featureKey: 'training' }
	];

	let profile = $derived(auth.bootstrap?.profile ?? null);
	let moreItems = $derived(filterByFeatures(MORE_ITEMS, auth.bootstrap?.featureFlags));

	function initials(name: string) {
		return name.split(' ').map((p) => p[0]).filter(Boolean).slice(0, 2).join('').toUpperCase();
	}

	async function handleLogout() {
		await auth.logout();
		goto('/login');
	}
</script>

<div class="page-header">
	<div>
		<h1 class="page-title">You</h1>
	</div>
</div>

<div class="card">
	<div class="card-body profile-body">
		<span class="avatar" style="width: 40px; height: 40px; font-size: 15px;">{initials(profile?.full_name ?? auth.user?.email ?? '?')}</span>
		<div>
			<p class="row-title">{profile?.full_name ?? auth.user?.email ?? 'Account'}</p>
			{#if profile?.employee_code}<p class="row-meta">Employee ID: {profile.employee_code}</p>{/if}
			{#if profile?.role}<p class="row-meta" style="text-transform: capitalize;">{profile.role}</p>{/if}
		</div>
	</div>
</div>

{#if pushPermission.state === 'denied'}
	<div class="card" style="margin-top: 14px;">
		<div class="card-body notif-notice">
			<p class="row-title">Notifications are off</p>
			<p class="row-meta">
				You won't get alerts for new chat messages or announcements. Enable them in your device Settings → Notifications → SessionPilot OPS.
			</p>
			<button class="btn btn-primary full-width" style="margin-top: 10px;" onclick={enableNotifications} disabled={requesting}>
				{requesting ? 'Checking…' : 'Try enabling again'}
			</button>
		</div>
	</div>
{/if}

{#if moreItems.length > 0}
	<div class="card" style="margin-top: 14px;">
		<div class="card-header"><span class="card-title">More</span></div>
		<div class="card-body" style="padding: 0;">
			{#each moreItems as item (item.href)}
				<a class="list-row" style="text-decoration: none; color: inherit;" href={item.href}>
					<p class="row-title">{item.label}</p>
				</a>
			{/each}
		</div>
	</div>
{/if}

<button class="btn btn-ghost full-width logout-btn" style="margin-top: 20px;" onclick={handleLogout}>Log out</button>

<style>
	.profile-body {
		display: flex;
		align-items: center;
		gap: 12px;
	}
	.logout-btn {
		color: var(--danger);
	}
	.notif-notice .row-meta {
		margin-top: 4px;
		line-height: 1.5;
	}
</style>
