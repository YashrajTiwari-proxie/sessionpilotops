// Apple Push Notification service (HTTP/2 provider API) sender - used for iOS
// push tokens. Needs an APNs Auth Key (.p8, generated in the Apple Developer
// portal under Certificates, Identifiers & Profiles -> Keys) stored as the
// APNS_PRIVATE_KEY env var, plus APNS_KEY_ID / APNS_TEAM_ID / APNS_BUNDLE_ID.
//
// Uses node:http2 rather than fetch() - APNs requires HTTP/2 and refuses
// plain HTTP/1.1 connections outright, but Node's built-in fetch (undici)
// doesn't negotiate HTTP/2 on its default dispatcher. Against most HTTPS
// APIs (FCM included) that difference is invisible because the server also
// accepts HTTP/1.1; APNs is one of the few that doesn't, and the failure
// shows up as an opaque "fetch failed" with no further detail.

import http2 from 'node:http2';
import { SignJWT, importPKCS8 } from 'jose';
import type { PushNotification, SendResult } from './types';

export type ApnsConfig = { keyId: string; teamId: string; privateKey: string; bundleId: string; production: boolean };
export type { PushNotification, SendResult };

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

// APNs expects providers to hold a persistent HTTP/2 connection open and
// multiplex requests over it rather than reconnecting per-notification -
// cached per host (production/sandbox) the same way the provider token is,
// and transparently reconnected if the session ever closes/errors out.
const cachedSessions = new Map<string, http2.ClientHttp2Session>();

function getSession(host: string): http2.ClientHttp2Session {
	const existing = cachedSessions.get(host);
	if (existing && !existing.closed && !existing.destroyed) return existing;

	const session = http2.connect(host);
	session.on('error', () => {});
	session.on('close', () => {
		if (cachedSessions.get(host) === session) cachedSessions.delete(host);
	});
	cachedSessions.set(host, session);
	return session;
}

function postToApns(host: string, path: string, headers: Record<string, string>, body: string): Promise<{ status: number; json: unknown }> {
	return new Promise((resolve, reject) => {
		const req = getSession(host).request({ ':method': 'POST', ':path': path, ...headers });

		let status = 0;
		let data = '';
		req.on('response', (responseHeaders) => {
			status = Number(responseHeaders[':status']);
		});
		req.setEncoding('utf8');
		req.on('data', (chunk: string) => {
			data += chunk;
		});
		req.on('end', () => {
			try {
				resolve({ status, json: data ? JSON.parse(data) : null });
			} catch (err) {
				reject(err);
			}
		});
		req.on('error', reject);
		req.end(body);
	});
}

/** Sends to each iOS token individually. */
export async function sendApns(config: ApnsConfig, tokens: string[], notification: PushNotification): Promise<SendResult> {
	if (tokens.length === 0) return { succeeded: 0, deadTokens: [], errors: [] };
	const providerToken = await getProviderToken(config);
	const host = config.production ? 'https://api.push.apple.com' : 'https://api.sandbox.push.apple.com';
	const deadTokens: string[] = [];
	const errors: string[] = [];
	let succeeded = 0;

	await Promise.all(
		tokens.map(async (token) => {
			try {
				const { status, json } = await postToApns(
					host,
					`/3/device/${token}`,
					{
						authorization: `bearer ${providerToken}`,
						'apns-topic': config.bundleId,
						'apns-push-type': 'alert',
						'apns-priority': '10',
						'content-type': 'application/json'
					},
					JSON.stringify({
						aps: {
							alert: { title: notification.title, body: notification.body },
							sound: 'default'
						},
						deeplink: notification.deeplink,
						...notification.data
					})
				);

				if (status >= 200 && status < 300) {
					succeeded++;
					return;
				}

				const reason = (json as { reason?: string } | null)?.reason;
				if (status === 410 || reason === 'BadDeviceToken' || reason === 'Unregistered') {
					// This silently deletes the token from push_tokens (see
					// dispatch.ts) - logging here is the only way to ever
					// see *why* Apple rejected it (env mismatch, malformed
					// token, etc.) before the row disappears.
					console.error(`[push] APNs marking token dead - ${status} ${reason ?? ''}: ${JSON.stringify(json)}`);
					deadTokens.push(token);
				} else {
					const message = `APNs ${status} ${reason ?? ''}: ${JSON.stringify(json)}`;
					errors.push(message);
					console.error(`[push] ${message}`);
				}
			} catch (err) {
				// A network/connection-level failure for one token must not
				// abort the whole batch (Promise.all would otherwise reject
				// as soon as the first one throws, silently dropping every
				// other still-in-flight token in this send).
				const message = `APNs request failed: ${err instanceof Error ? err.message : String(err)}`;
				errors.push(message);
				console.error(`[push] ${message}`);
			}
		})
	);

	return { succeeded, deadTokens, errors };
}
