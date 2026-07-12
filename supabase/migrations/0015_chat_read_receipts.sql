-- Tracks, per user per conversation, when they last read it - powers the
-- unread indicator in the chat sidebar.

create table chat_read_receipts (
	conversation_id uuid not null references chat_conversations (id) on delete cascade,
	profile_id uuid not null references profiles (id) on delete cascade,
	last_read_at timestamptz not null default now(),
	primary key (conversation_id, profile_id)
);

alter table chat_read_receipts enable row level security;

create policy "chat_read_receipts_select" on chat_read_receipts for select
	using (profile_id = auth.uid());

create policy "chat_read_receipts_insert" on chat_read_receipts for insert
	with check (profile_id = auth.uid() and public.is_chat_member(conversation_id));

create policy "chat_read_receipts_update" on chat_read_receipts for update
	using (profile_id = auth.uid())
	with check (profile_id = auth.uid());
