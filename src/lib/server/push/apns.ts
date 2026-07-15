// Apple Push Notification service (HTTP/2 provider API) sender - used for iOS
// push tokens. Needs an APNs Auth Key (.p8, generated in the Apple Developer
// portal under Certificates, Identifiers & Profiles -> Keys) stored as the
// APNS_PRIVATE_KEY env var, plus APNS_KEY_ID / APNS_TEAM_ID / APNS_BUNDLE_ID.

import { SignJWT, importPKCS8 } from 'jose';

export type ApnsConfig = { keyId: string; teamId: string; privateKey: string; bundleId: string; production: boolean };

export type PushNotification = { title: string; body: string; deeplink: string };

let cachedProviderToken: { token: string; mintedAt: number; teamId: string } | null = null;

async function getProviderToken(config: ApnsConfig): Promise<string> {
	// APNs asks providers not to mint a new token more than once per ~20 min.
	if (cachedProviderToken && cachedProviderToken.teamId === config.teamId && Date.now() - cachedProviderToken.mintedAt < 15 * 60_000) {
		return cachedProviderToken.token;
	}

	const key = await importPKCS8(config.privateKey, 'ES256');
	const token = await new SignJWT({})
		.setProtectedHeader({ alg: 'ES256', kid: config.keyId })
		.setIssuer(config.teamId)
		.setIssuedAt()
		.sign(key);

	cachedProviderToken = { token, mintedAt: Date.now(), teamId: config.teamId };
	return token;
}

/** Sends to each iOS token individually - returns tokens that should be deleted (unregistered/invalid). */
export async function sendApns(config: ApnsConfig, tokens: string[], notification: PushNotification): Promise<string[]> {
	if (tokens.length === 0) return [];
	const providerToken = await getProviderToken(config);
	const host = config.production ? 'https://api.push.apple.com' : 'https://api.sandbox.push.apple.com';
	const deadTokens: string[] = [];

	await Promise.all(
		tokens.map(async (token) => {
			const res = await fetch(`${host}/3/device/${token}`, {
				method: 'POST',
				headers: {
					authorization: `bearer ${providerToken}`,
					'apns-topic': config.bundleId,
					'apns-push-type': 'alert',
					'apns-priority': '10'
				},
				body: JSON.stringify({
					aps: { alert: { title: notification.title, body: notification.body }, sound: 'default' },
					deeplink: notification.deeplink
				})
			});

			if (!res.ok) {
				const json = await res.json().catch(() => null);
				if (res.status === 410 || json?.reason === 'BadDeviceToken' || json?.reason === 'Unregistered') {
					deadTokens.push(token);
				} else {
					console.error(`[push] APNs send failed for a token: ${res.status} ${JSON.stringify(json)}`);
				}
			}
		})
	);

	return deadTokens;
}
