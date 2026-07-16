import { platform } from '@tauri-apps/plugin-os';
import { Store } from '@tauri-apps/plugin-store';
import {
	isPermissionGranted,
	requestPermission,
	registerForPushNotifications,
	unregisterForPushNotifications,
	onNotificationClicked,
	onNotificationReceived,
	sendNotification,
	createChannel,
	Importance
} from '@choochmeque/tauri-plugin-notifications-api';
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

/** Reactive so screens (the You tab) can show a clear "notifications are
 * off" notice instead of push silently never arriving with no explanation
 * anywhere. 'unsupported' covers desktop dev, where there's nothing to ask. */
let permissionState = $state<'granted' | 'denied' | 'unsupported' | 'checking'>('checking');

export const pushPermission = {
	get state() {
		return permissionState;
	}
};

/** Re-checks the OS-level permission without prompting - call when a screen
 * that surfaces this status becomes visible, since the user may have
 * changed it from system Settings since the last check. */
export async function refreshPushPermissionState(): Promise<void> {
	if (!currentPlatform()) {
		permissionState = 'unsupported';
		return;
	}
	try {
		permissionState = (await isPermissionGranted()) ? 'granted' : 'denied';
	} catch (err) {
		console.error('[push] permission check failed', err);
	}
}

/**
 * Android-only - iOS has no channel concept, notification sound/importance is
 * set per-notification instead. These ids must match exactly what
 * src/lib/server/push/dispatch.ts sets as `channelId`, or Android silently
 * falls back to a generic, sound-less, low-importance default channel.
 *
 * Channel settings (sound, importance, vibration) are locked by Android after
 * first creation - the user can still override them from system settings,
 * but this app can never downgrade/change them later, only create once.
 *
 * `sound` is deliberately omitted - the native plugin treats it as a raw
 * resource filename (res/raw/<name>.*), not a "use system default" keyword,
 * so passing the literal string "default" points at a resource that doesn't
 * exist and the channel ends up silently soundless. Leaving it unset lets
 * Android's own NotificationChannel constructor apply its built-in default
 * notification sound.
 *
 * Ids carry a "-v2" suffix: any device that already registered the old
 * "messages"/"announcements"/"urgent-announcements" channels before this
 * fix has them permanently locked in their old (broken, soundless) config -
 * calling createChannel() again with the same id is a silent no-op, it does
 * NOT update an existing channel. Bumping the id makes every device
 * register a brand-new channel with the corrected settings instead of
 * requiring a manual uninstall/clear-data. The old ids are simply abandoned
 * (harmless - just an unused channel left in system settings).
 */
async function ensureNotificationChannels(): Promise<void> {
	if (currentPlatform() !== 'android') return;
	try {
		await createChannel({ id: 'messages-v2', name: 'Chat messages', importance: Importance.High, vibration: true });
		await createChannel({ id: 'announcements-v2', name: 'Announcements', importance: Importance.High, vibration: true });
		await createChannel({
			id: 'urgent-announcements-v2',
			name: 'Urgent announcements',
			importance: Importance.High,
			vibration: true,
			lights: true,
			lightColor: '#f48d16'
		});
	} catch (err) {
		console.error('[push] channel creation failed', err);
	}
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
	if (!platformName) {
		permissionState = 'unsupported';
		return;
	}

	try {
		await ensureNotificationChannels();

		let granted = await isPermissionGranted();
		if (!granted) {
			const permission = await requestPermission();
			granted = permission === 'granted';
		}
		permissionState = granted ? 'granted' : 'denied';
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

/** Registers the tap-to-open and foreground-display handlers once at app
 * root - covers both a tap while running and a cold start launched by
 * tapping a notification. */
export async function initPushHandlers(): Promise<void> {
	if (!currentPlatform()) return;

	await onNotificationClicked((data) => {
		const deeplink = data.data?.deeplink;
		if (deeplink) goto(deeplink);
	});

	// Both the Android and iOS sides of this plugin deliberately suppress the
	// OS's own foreground presentation for *push* notifications (Android:
	// onMessageReceived only fires this JS event and never calls its
	// notification-builder path; iOS: willPresent() returns an empty
	// UNNotificationPresentationOptions for anything delivered via
	// UNPushNotificationTrigger) - by design, so the app can decide what to
	// do with a push that arrives while it's already open. Without this,
	// a push received in the foreground is completely invisible: no banner,
	// no sound, nothing. Re-posting it ourselves through sendNotification()
	// routes it through the same channel-based (Android) / system (iOS)
	// sound handling a backgrounded delivery gets.
	await onNotificationReceived((notification) => {
		if (notification.source !== 'push') return;
		sendNotification({
			id: notification.id,
			title: notification.title,
			body: notification.body,
			channelId: notification.channelId,
			extra: notification.extra
		}).catch((err) => console.error('[push] foreground display failed', err));
	});
}
