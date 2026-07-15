// Called by the Postgres trigger in supabase/migrations/0042_chat_push_webhook.sql
// whenever a chat message is inserted (see src/lib/server/push/dispatch.ts for
// why the database itself has to be the trigger point for chat). Not meant to
// be called by anything else - authenticated by a shared secret, not a user
// session, since Postgres has no user session to attach.

import { json, text } from '@sveltejs/kit';
import type { RequestHandler } from './$types';
import { PUSH_WEBHOOK_SECRET } from '$env/static/private';
import { dispatchPush, type PushDispatchPayload } from '$lib/server/push/dispatch';

export const POST: RequestHandler = async ({ request }) => {
	if (!PUSH_WEBHOOK_SECRET || request.headers.get('x-push-secret') !== PUSH_WEBHOOK_SECRET) {
		return text('Unauthorized', { status: 401 });
	}

	let payload: PushDispatchPayload;
	try {
		payload = await request.json();
	} catch {
		return text('Invalid JSON', { status: 400 });
	}

	try {
		const result = await dispatchPush(payload);
		return json(result);
	} catch (err) {
		// Never bubble as a 5xx that would make the Postgres trigger's http_post
		// treat it as retryable - log and acknowledge instead.
		console.error('[push-dispatch] unhandled error', err);
		return json({ error: String(err) });
	}
};
