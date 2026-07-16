/**
 * `channelId` must match a channel already created on-device (see
 * mobile/src/lib/push.ts's createChannel() calls) - Android silently falls
 * back to a default (sound-less, low-importance) channel if the referenced
 * one doesn't exist, so the two have to stay in sync.
 *
 * The "-v2" suffix exists because Android notification channels are
 * immutable after first creation - a device that already registered
 * "messages"/etc. under the old (soundless, buggy) config would keep that
 * broken channel forever, since re-running createChannel() with the same id
 * is a no-op. Bumping the id forces every device to register a fresh
 * channel with the corrected (default-sound) settings instead of requiring
 * everyone to uninstall/clear app data.
 */
export type PushNotification = {
	title: string;
	body: string;
	deeplink: string;
	channelId: 'messages-v2' | 'announcements-v2' | 'urgent-announcements-v2';
	data?: Record<string, string>;
};

export type SendResult = { succeeded: number; deadTokens: string[]; errors: string[] };
