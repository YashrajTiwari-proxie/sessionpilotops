// Firebase Cloud Messaging (HTTP v1) sender - used for Android push tokens.
// Needs a Firebase service account JSON (project console -> Project settings
// -> Service accounts -> Generate new private key) stored as the
// FCM_SERVICE_ACCOUNT_JSON env var.

import { SignJWT, importPKCS8 } from 'jose';

export type ServiceAccount = { project_id: string; client_email: string; private_key: string };

export type PushNotification = { title: string; body: string; deeplink: string };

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

/** Sends to each Android token individually - returns tokens that should be deleted (unregistered/invalid). */
export async function sendFcm(serviceAccount: ServiceAccount, tokens: string[], notification: PushNotification): Promise<string[]> {
	if (tokens.length === 0) return [];
	const accessToken = await getAccessToken(serviceAccount);
	const deadTokens: string[] = [];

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
						data: { deeplink: notification.deeplink }
					}
				})
			});

			if (!res.ok) {
				const json = await res.json().catch(() => null);
				const status = json?.error?.status;
				if (status === 'UNREGISTERED' || status === 'NOT_FOUND' || status === 'INVALID_ARGUMENT') {
					deadTokens.push(token);
				} else {
					console.error(`[push] FCM send failed for a token: ${JSON.stringify(json)}`);
				}
			}
		})
	);

	return deadTokens;
}
