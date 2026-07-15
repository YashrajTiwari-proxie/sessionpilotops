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
-- The URL and shared secret are stored in Supabase Vault rather than
-- hardcoded, so nothing sensitive ends up in this (committed) file. Vault is
-- a direct table read (not a session-scoped setting), so - unlike Postgres
-- GUC settings via `alter database ... set ...` - it doesn't require a fresh
-- connection to pick up a change. Set them once per environment via the SQL
-- editor (NOT as a migration):
--
--   select vault.create_secret('https://your-domain/api/internal/push-dispatch', 'push_dispatch_url');
--   select vault.create_secret('<same value as the app's PUSH_WEBHOOK_SECRET env var>', 'push_webhook_secret');
--
-- (if you already ran the old GUC-based version of this migration, this
-- replace is safe to re-run - it just swaps how the two values are read.)
-- See PUSH_NOTIFICATIONS_SETUP.md for the full walkthrough.

create extension if not exists pg_net schema extensions;

create or replace function public.notify_chat_message_push()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
	webhook_url text;
	webhook_secret text;
begin
	select decrypted_secret into webhook_url from vault.decrypted_secrets where name = 'push_dispatch_url';
	select decrypted_secret into webhook_secret from vault.decrypted_secrets where name = 'push_webhook_secret';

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

drop trigger if exists chat_messages_push_notify on chat_messages;

create trigger chat_messages_push_notify
after insert on chat_messages
for each row execute function public.notify_chat_message_push();
