-- Fires a push notification whenever a chat message is inserted, by calling
-- the main app's /api/internal/push-dispatch endpoint (see
-- src/lib/server/push/dispatch.ts). Messages are inserted client-side from
-- both the web and mobile apps with no server chokepoint, so the database
-- itself is the only reliable interception point.
--
-- This is what Supabase's hosted "Database Webhooks" dashboard feature does
-- under the hood (a trigger + pg_net.http_post) - authored directly here
-- instead since self-hosted Supabase doesn't ship that dashboard feature.
--
-- The URL and shared secret are read from Postgres settings rather than
-- hardcoded, so nothing sensitive ends up in this (committed) file. Set them
-- once per environment via the SQL editor (NOT as a migration):
--
--   alter database postgres set app.settings.push_dispatch_url = 'https://your-domain/api/internal/push-dispatch';
--   alter database postgres set app.settings.push_webhook_secret = '<same value as the app's PUSH_WEBHOOK_SECRET env var>';
--
-- (existing connections need to reconnect to pick up a changed setting - the
-- SQL editor's next query will already be a fresh connection.) See
-- PUSH_NOTIFICATIONS_SETUP.md for the full walkthrough.

create extension if not exists pg_net schema extensions;

create or replace function public.notify_chat_message_push()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
	webhook_url text := current_setting('app.settings.push_dispatch_url', true);
	webhook_secret text := current_setting('app.settings.push_webhook_secret', true);
begin
	if webhook_url is null or webhook_secret is null or webhook_url = '' or webhook_secret = '' then
		-- Not configured yet (see PUSH_NOTIFICATIONS_SETUP.md) - skip quietly
		-- rather than fail every chat message insert.
		return new;
	end if;

	perform net.http_post(
		url := webhook_url,
		headers := jsonb_build_object('content-type', 'application/json', 'x-push-secret', webhook_secret),
		body := jsonb_build_object(
			'table', 'chat_messages',
			'record', jsonb_build_object(
				'id', new.id,
				'conversation_id', new.conversation_id,
				'sender_id', new.sender_id,
				'body', new.body,
				'photo_path', new.photo_path
			)
		)
	);

	return new;
end;
$$;

create trigger chat_messages_push_notify
after insert on chat_messages
for each row execute function public.notify_chat_message_push();
