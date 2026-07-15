import { platform } from '@tauri-apps/plugin-os';
import { Store } from '@tauri-apps/plugin-store';
import { isPermissionGranted, requestPermission, registerForPushNotifications, unregisterForPushNotifications, onNotificationClicked } from '@choochmeque/tauri-plugin-notifications-api';
import { goto } from '$app/navigation';
import { api } from './api';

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

/**
 * Call after login/app-init once a session exists. No-op on desktop (dev).
 *
 * Goes through /api/mobile/push-token rather than writing to Supabase
 * directly from the client - a silent client-side failure here (RLS, a bad
 * payload, whatever) previously had zero visibility anywhere; routing it
 * through the same api.ts helper every other mobile call uses means it now
 * gets the same `[api] -> ...` / `[api] <- status ...` console logging.
 */
export async function registerAndSyncPushToken(): Promise<void> {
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
		await api.post('/api/mobile/push-token', { action: 'register', platform: platformName, token });

		const store = await tokenStore();
		await store.set('last_token', token);
		await store.save();
	} catch (err) {
		console.error('[push] registration failed', err);
	}
}

/** Call before signing out. Best-effort - never blocks logout. */
export async function deregisterPushToken(): Promise<void> {
	const platformName = currentPlatform();
	if (!platformName) return;

	try {
		const store = await tokenStore();
		const token = await store.get<string>('last_token');

		await unregisterForPushNotifications().catch(() => {});

		if (token) {
			await api.post('/api/mobile/push-token', { action: 'unregister', token });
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
