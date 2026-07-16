// Firebase Cloud Messaging (HTTP v1) sender - used for Android push tokens.
// Needs a Firebase service account JSON (project console -> Project settings
// -> Service accounts -> Generate new private key) stored as the
// FCM_SERVICE_ACCOUNT_JSON env var.

import { SignJWT, importPKCS8 } from 'jose';
import type { PushNotification, SendResult } from './types';

export type ServiceAccount = { project_id: string; client_email: string; private_key: string };
export type { PushNotification, SendResult };

let cachedAccessToken: { token: string; expiresAt: number } | null = null;

async function getAccessToken(serviceAccount: ServiceAccount): Promise<string> {
	if (cachedAccessToken && cachedAccessToken.expiresAt > Date.now() + 60_000) {
		return cachedAccessToken.token;
	}

	const key = await importPKCS8(serviceAccount.private_key, 'RS256');
	const now = Math.floor(Date.now() / 1000);
	const assertion = await new SignJWT({
		scope: 'https://www.googleapis.com/auth/firebase.messaging'
	})
		.setProtectedHeader({ alg: 'RS256' })
		.setIssuer(serviceAccount.client_email)
		.setSubject(serviceAccount.client_email)
		.setAudience('https://oauth2.googleapis.com/token')
		.setIssuedAt(now)
		.setExpirationTime(now + 3600)
		.sign(key);

	const res = await fetch('https://oauth2.googleapis.com/token', {
		method: 'POST',
		headers: { 'content-type': 'application/x-www-form-urlencoded' },
		body: new URLSearchParams({
			grant_type: 'urn:ietf:params:oauth:grant-type:jwt-bearer',
			assertion
		})
	});
	const json = await res.json();
	if (!res.ok) throw new Error(`FCM token exchange failed: ${JSON.stringify(json)}`);

	cachedAccessToken = { token: json.access_token, expiresAt: Date.now() + json.expires_in * 1000 };
	return cachedAccessToken.token;
}

/** Sends to each Android token individually. */
export async function sendFcm(serviceAccount: ServiceAccount, tokens: string[], notification: PushNotification): Promise<SendResult> {
	if (tokens.length === 0) return { succeeded: 0, deadTokens: [], errors: [] };
	const accessToken = await getAccessToken(serviceAccount);
	const deadTokens: string[] = [];
	const errors: string[] = [];
	let succeeded = 0;

	await Promise.all(
		tokens.map(async (token) => {
			const res = await fetch(`https://fcm.googleapis.com/v1/projects/${serviceAccount.project_id}/messages:send`, {
				method: 'POST',
				headers: {
					authorization: `Bearer ${accessToken}`,
					'content-type': 'application/json'
				},
				body: JSON.stringify({
					message: {
						token,
						notification: { title: notification.title, body: notification.body },
						// `sound` here is effectively decorative - on Android O+ the
						// notification channel (see mobile/src/lib/push.ts) is what
						// actually governs sound/importance/vibration for a given
						// channel_id, this field is just kept for parity with apns.ts.
						android: {
							notification: {
								channel_id: notification.channelId,
								sound: 'default'
							}
						},
						data: {
							deeplink: notification.deeplink,
							...notification.data
						}
					}
				})
			});

			if (res.ok) {
				succeeded++;
				return;
			}

			const json = await res.json().catch(() => null);
			const status = json?.error?.status;
			if (status === 'UNREGISTERED' || status === 'NOT_FOUND' || status === 'INVALID_ARGUMENT') {
				// Silently deleted from push_tokens by dispatch.ts - log why
				// before it disappears (see apns.ts for the same pattern).
				console.error(`[push] FCM marking token dead - ${res.status} ${status ?? ''}: ${json?.error?.message ?? JSON.stringify(json)}`);
				deadTokens.push(token);
			} else {
				const message = `FCM ${res.status} ${status ?? ''}: ${json?.error?.message ?? JSON.stringify(json)}`;
				errors.push(message);
				console.error(`[push] ${message}`);
			}
		})
	);

	return { succeeded, deadTokens, errors };
}
