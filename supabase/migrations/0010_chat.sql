-- Team chat: one shared feed per restaurant. Real-time via Supabase Realtime.

create table chat_messages (
	id uuid primary key default gen_random_uuid(),
	restaurant_id uuid not null references restaurants (id) on delete cascade,
	sender_id uuid not null references profiles (id),
	body text,
	photo_path text,
	created_at timestamptz not null default now(),
	constraint chat_messages_has_content check (body is not null or photo_path is not null)
);

create index chat_messages_restaurant_created_idx on chat_messages (restaurant_id, created_at);

alter table chat_messages enable row level security;

create policy "chat_messages_select" on chat_messages for select
	using (restaurant_id = public.current_restaurant_id());

create policy "chat_messages_insert" on chat_messages for insert
	with check (restaurant_id = public.current_restaurant_id() and sender_id = auth.uid());

create policy "chat_messages_delete" on chat_messages for delete
	using (
		restaurant_id = public.current_restaurant_id()
		and (sender_id = auth.uid() or public.is_manager_or_above())
	);

-- Live updates in the chat UI.
alter publication supabase_realtime add table chat_messages;

-- ---------- Photo attachments ----------

insert into storage.buckets (id, name, public)
values ('chat-photos', 'chat-photos', false)
on conflict (id) do nothing;

create policy "chat_photos_select" on storage.objects for select
	using (
		bucket_id = 'chat-photos'
		and (storage.foldername(name)) [1] = public.current_restaurant_id()::text
	);

create policy "chat_photos_insert" on storage.objects for insert
	with check (
		bucket_id = 'chat-photos'
		and (storage.foldername(name)) [1] = public.current_restaurant_id()::text
		and (storage.foldername(name)) [2] = auth.uid()::text
	);

create policy "chat_photos_delete" on storage.objects for delete
	using (
		bucket_id = 'chat-photos'
		and (storage.foldername(name)) [1] = public.current_restaurant_id()::text
		and ((storage.foldername(name)) [2] = auth.uid()::text or public.is_manager_or_above())
	);
