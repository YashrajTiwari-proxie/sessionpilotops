import { platform } from '@tauri-apps/plugin-os';
import { Store } from '@tauri-apps/plugin-store';
import { isPermissionGranted, requestPermission, registerForPushNotifications, unregisterForPushNotifications, onNotificationClicked } from '@choochmeque/tauri-plugin-notifications-api';
import { goto } from '$app/navigation';
import { getSupabase } from './mobileSupabase';

/** Where this device's own last-registered token is cached, so logout can
 * deregister the exact row regardless of what unregisterForPushNotifications()
 * itself returns. */
async function tokenStore() {
	return Store.load('push.json');
}

function currentPlatform(): 'ios' | 'android' | null {
	const p = platform();
	return p === 'ios' || p === 'android' ? p : null;
}

/** Call after login/app-init once a session exists. No-op on desktop (dev). */
export async function registerAndSyncPushToken(profileId: string): Promise<void> {
	const platformName = currentPlatform();
	if (!platformName) return;

	try {
		let granted = await isPermissionGranted();
		if (!granted) {
			const permission = await requestPermission();
			granted = permission === 'granted';
		}
		if (!granted) return;

		const token = await registerForPushNotifications();
		const supabase = await getSupabase();
		const { error } = await supabase.from('push_tokens').upsert({ profile_id: profileId, platform: platformName, token }, { onConflict: 'profile_id,token' });
		if (error) throw error;

		const store = await tokenStore();
		await store.set('last_token', token);
		await store.save();
	} catch (err) {
		console.error('[push] registration failed', err);
	}
}

/** Call before signing out. Best-effort - never blocks logout. */
export async function deregisterPushToken(profileId: string): Promise<void> {
	const platformName = currentPlatform();
	if (!platformName) return;

	try {
		const store = await tokenStore();
		const token = await store.get<string>('last_token');

		await unregisterForPushNotifications().catch(() => {});

		if (token) {
			const supabase = await getSupabase();
			await supabase.from('push_tokens').delete().eq('profile_id', profileId).eq('token', token);
			await store.delete('last_token');
			await store.save();
		}
	} catch (err) {
		console.error('[push] deregistration failed', err);
	}
}

/** Registers the tap-to-open handler once at app root - covers both a tap
 * while running and a cold start launched by tapping a notification. */
export async function initPushTapHandling(): Promise<void> {
	if (!currentPlatform()) return;

	await onNotificationClicked((data) => {
		const deeplink = data.data?.deeplink;
		if (deeplink) goto(deeplink);
	});
}
