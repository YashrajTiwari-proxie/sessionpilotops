// Core push-sending logic for chat messages and announcements, shared by:
//  - src/routes/api/internal/push-dispatch/+server.ts, which a Postgres
//    trigger (supabase/migrations/0042_chat_push_webhook.sql) calls over HTTP
//    whenever a chat_messages row is inserted - messages are written
//    client-side (web + mobile) with no server chokepoint, so the database
//    itself is the only reliable interception point for chat.
//  - src/lib/server/push.ts's notifyAnnouncementPush(), called directly
//    in-process right after an announcement insert (that path already has
//    one server chokepoint, so no HTTP round-trip is needed there).
//
// Originally written as a Supabase Edge Function, but self-hosted Supabase
// doesn't offer Edge Functions - this lives in the main app's server instead,
// which is reachable from a Postgres trigger via a plain HTTP endpoint.

import { FCM_SERVICE_ACCOUNT_JSON, APNS_KEY_ID, APNS_TEAM_ID, APNS_PRIVATE_KEY, APNS_BUNDLE_ID, APNS_PRODUCTION } from '$env/static/private';
import { getSupabaseAdmin } from '../supabaseAdmin';
import { sendFcm, type ServiceAccount } from './fcm';
import { sendApns, type ApnsConfig } from './apns';
import type { PushNotification } from './types';

export type ChatMessagePayload = {
	table: 'chat_messages';
	record: { id: string; conversation_id: string; sender_id: string; body: string | null; photo_path: string | null };
};

export type AnnouncementPayload = {
	type: 'announcement';
	record: { id: string; restaurant_id: string; title: string; body: string | null; urgent: boolean; created_by: string };
};

export type PushDispatchPayload = ChatMessagePayload | AnnouncementPayload;

function getFcmServiceAccount(): ServiceAccount | null {
	if (!FCM_SERVICE_ACCOUNT_JSON) return null;
	try {
		return JSON.parse(FCM_SERVICE_ACCOUNT_JSON);
	} catch {
		console.error('[push] FCM_SERVICE_ACCOUNT_JSON is not valid JSON');
		return null;
	}
}

function getApnsConfig(): ApnsConfig | null {
	if (!APNS_KEY_ID || !APNS_TEAM_ID || !APNS_PRIVATE_KEY || !APNS_BUNDLE_ID) return null;
	return {
		keyId: APNS_KEY_ID,
		teamId: APNS_TEAM_ID,
		privateKey: APNS_PRIVATE_KEY.replace(/\\n/g, '\n'),
		bundleId: APNS_BUNDLE_ID,
		production: (APNS_PRODUCTION || 'false') === 'true'
	};
}

async function resolveChatRecipients(record: ChatMessagePayload['record']) {
	const supabase = getSupabaseAdmin();
	const { data: conversation } = await supabase.from('chat_conversations').select('restaurant_id, type').eq('id', record.conversation_id).single();
	if (!conversation) return { recipientIds: [] as string[], title: 'New message' };

	let recipientIds: string[];
	if (conversation.type === 'team') {
		const { data } = await supabase
			.from('profiles')
			.select('id')
			.eq('restaurant_id', conversation.restaurant_id)
			.eq('employment_status', 'active')
			.neq('id', record.sender_id);
		recipientIds = (data ?? []).map((p) => p.id);
	} else {
		const { data } = await supabase.from('chat_conversation_members').select('profile_id').eq('conversation_id', record.conversation_id).neq('profile_id', record.sender_id);
		recipientIds = (data ?? []).map((m) => m.profile_id);
	}

	const { data: sender } = await supabase.from('profiles').select('full_name').eq('id', record.sender_id).single();
	return { recipientIds, title: sender?.full_name ?? 'New message' };
}

async function resolveAnnouncementRecipients(record: AnnouncementPayload['record']) {
	const supabase = getSupabaseAdmin();
	const { data } = await supabase
		.from('profiles')
		.select('id')
		.eq('restaurant_id', record.restaurant_id)
		.eq('employment_status', 'active')
		.neq('id', record.created_by);
	return (data ?? []).map((p) => p.id);
}

export type DispatchResult = { attempted: number; sent: number; deadTokensRemoved: number; errors: string[] };

export async function dispatchPush(payload: PushDispatchPayload): Promise<DispatchResult> {
	const supabase = getSupabaseAdmin();

	let recipientIds: string[];
	let notification: PushNotification;

	if ('table' in payload) {
		const { recipientIds: ids, title } = await resolveChatRecipients(payload.record);
		recipientIds = ids;
		notification = {
			title,
			body: payload.record.body?.slice(0, 120) || (payload.record.photo_path ? '📷 Photo' : 'New message'),
			deeplink: `/chat/${payload.record.conversation_id}`,
			channelId: 'messages-v2',
			data: { type: 'chat', conversationId: payload.record.conversation_id }
		};
	} else {
		recipientIds = await resolveAnnouncementRecipients(payload.record);
		notification = {
			title: (payload.record.urgent ? '🔴 ' : '') + payload.record.title,
			body: payload.record.body?.slice(0, 120) ?? '',
			deeplink: '/announcements',
			channelId: payload.record.urgent ? 'urgent-announcements-v2' : 'announcements-v2',
			data: { type: 'announcement', announcementId: payload.record.id, urgent: String(payload.record.urgent) }
		};
	}

	if (recipientIds.length === 0) return { attempted: 0, sent: 0, deadTokensRemoved: 0, errors: [] };

	const { data: tokenRows } = await supabase.from('push_tokens').select('token, platform').in('profile_id', recipientIds);
	const androidTokens = (tokenRows ?? []).filter((t) => t.platform === 'android').map((t) => t.token);
	const iosTokens = (tokenRows ?? []).filter((t) => t.platform === 'ios').map((t) => t.token);

	const fcmServiceAccount = getFcmServiceAccount();
	const apnsConfig = getApnsConfig();

	const errors: string[] = [];
	if (androidTokens.length > 0 && !fcmServiceAccount) errors.push('FCM_SERVICE_ACCOUNT_JSON is not configured - Android tokens were skipped.');
	if (iosTokens.length > 0 && !apnsConfig) errors.push('APNS_* env vars are not fully configured - iOS tokens were skipped.');

	const [fcmResult, apnsResult] = await Promise.all([
		fcmServiceAccount
			? sendFcm(fcmServiceAccount, androidTokens, notification).catch((err) => {
					const message = `FCM batch failed: ${err instanceof Error ? err.message : String(err)}`;
					console.error(`[push] ${message}`);
					return { succeeded: 0, deadTokens: [], errors: [message] };
				})
			: { succeeded: 0, deadTokens: [] as string[], errors: [] as string[] },
		apnsConfig
			? sendApns(apnsConfig, iosTokens, notification).catch((err) => {
					const message = `APNs batch failed: ${err instanceof Error ? err.message : String(err)}`;
					console.error(`[push] ${message}`);
					return { succeeded: 0, deadTokens: [], errors: [message] };
				})
			: { succeeded: 0, deadTokens: [] as string[], errors: [] as string[] }
	]);

	const deadTokens = [...fcmResult.deadTokens, ...apnsResult.deadTokens];
	if (deadTokens.length > 0) {
		await supabase.from('push_tokens').delete().in('token', deadTokens);
	}

	return {
		attempted: androidTokens.length + iosTokens.length,
		sent: fcmResult.succeeded + apnsResult.succeeded,
		deadTokensRemoved: deadTokens.length,
		errors: [...errors, ...fcmResult.errors, ...apnsResult.errors]
	};
}
