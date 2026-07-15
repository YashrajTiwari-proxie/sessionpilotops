import { dispatchPush, type AnnouncementPayload } from './push/dispatch';

/**
 * Fire-and-forget push send after a new announcement is created. Never
 * throws - a push delivery failure must never fail announcement creation, so
 * callers should invoke this without awaiting (or await + swallow) and just
 * log on error.
 */
export async function notifyAnnouncementPush(record: AnnouncementPayload['record']): Promise<void> {
	await dispatchPush({ type: 'announcement', record });
}
