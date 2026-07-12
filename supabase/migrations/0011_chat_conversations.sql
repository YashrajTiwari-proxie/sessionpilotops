-- Multi-conversation chat: the existing single restaurant-wide channel
-- becomes the "team" conversation; adds 1:1 direct messages and shift
-- groups (auto-synced membership from that day's shifts).

create type chat_conversation_type as enum ('team', 'direct', 'shift');

create table chat_conversations (
	id uuid primary key default gen_random_uuid(),
	restaurant_id uuid not null references restaurants (id) on delete cascade,
	type chat_conversation_type not null,
	branch_id uuid references branches (id) on delete cascade,
	shift_date date,
	created_by uuid references profiles (id),
	created_at timestamptz not null default now()
);

-- One team conversation per restaurant, one shift conversation per branch+day.
create unique index chat_conversations_team_unique on chat_conversations (restaurant_id) where type = 'team';
create unique index chat_conversations_shift_unique on chat_conversations (branch_id, shift_date) where type = 'shift';

create table chat_conversation_members (
	conversation_id uuid not null references chat_conversations (id) on delete cascade,
	profile_id uuid not null references profiles (id) on delete cascade,
	joined_at timestamptz not null default now(),
	primary key (conversation_id, profile_id)
);

-- A "team" conversation implicitly includes everyone in the restaurant, so
-- membership only needs to be tracked explicitly for direct/shift types.
create or replace function public.is_chat_member(conv_id uuid)
returns boolean
language sql
security definer
stable
set search_path = public
as $$
	select exists (
		select 1 from chat_conversations c
		where c.id = conv_id
		and (
			(c.type = 'team' and c.restaurant_id = public.current_restaurant_id())
			or exists (
				select 1 from chat_conversation_members m
				where m.conversation_id = c.id and m.profile_id = auth.uid()
			)
		)
	);
$$;

alter table chat_conversations enable row level security;
alter table chat_conversation_members enable row level security;

create policy "chat_conversations_select" on chat_conversations for select
	using (public.is_chat_member(id));

create policy "chat_conversations_insert" on chat_conversations for insert
	with check (restaurant_id = public.current_restaurant_id());

create policy "chat_conversation_members_select" on chat_conversation_members for select
	using (public.is_chat_member(conversation_id));

create policy "chat_conversation_members_insert" on chat_conversation_members for insert
	with check (profile_id = auth.uid() or public.is_chat_member(conversation_id));

create policy "chat_conversation_members_delete" on chat_conversation_members for delete
	using (profile_id = auth.uid() or public.is_manager_or_above());

alter publication supabase_realtime add table chat_conversations;
alter publication supabase_realtime add table chat_conversation_members;

-- ---------- Messages now belong to a conversation, not a flat restaurant channel ----------

alter table chat_messages add column conversation_id uuid references chat_conversations (id) on delete cascade;

-- Every restaurant gets a team conversation, not just ones that already have messages.
insert into chat_conversations (restaurant_id, type)
select id, 'team' from restaurants
on conflict do nothing;

update chat_messages m
set conversation_id = c.id
from chat_conversations c
where c.restaurant_id = m.restaurant_id and c.type = 'team' and m.conversation_id is null;

alter table chat_messages alter column conversation_id set not null;

-- Old policies reference restaurant_id, so they must go before the column does.
drop policy "chat_messages_select" on chat_messages;
drop policy "chat_messages_insert" on chat_messages;
drop policy "chat_messages_delete" on chat_messages;

alter table chat_messages drop column restaurant_id;

create index chat_messages_conversation_created_idx on chat_messages (conversation_id, created_at);

create policy "chat_messages_select" on chat_messages for select
	using (public.is_chat_member(conversation_id));

create policy "chat_messages_insert" on chat_messages for insert
	with check (sender_id = auth.uid() and public.is_chat_member(conversation_id));

create policy "chat_messages_delete" on chat_messages for delete
	using (sender_id = auth.uid() or public.is_manager_or_above());
