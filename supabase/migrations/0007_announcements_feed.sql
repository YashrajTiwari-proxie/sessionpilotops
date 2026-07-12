-- Turns announcements into a feed: urgent flag, reactions, and threaded comments.
-- Run after 0001-0006.

alter table announcements add column urgent boolean not null default false;

-- ---------- Reactions (one per profile per announcement, "like") ----------

create table announcement_reactions (
	id uuid primary key default gen_random_uuid(),
	announcement_id uuid not null references announcements (id) on delete cascade,
	profile_id uuid not null references profiles (id) on delete cascade,
	created_at timestamptz not null default now(),
	unique (announcement_id, profile_id)
);

alter table announcement_reactions enable row level security;

create policy "announcement_reactions_select" on announcement_reactions for select
	using (
		exists (
			select 1 from announcements a
			where a.id = announcement_reactions.announcement_id
			and a.restaurant_id = public.current_restaurant_id()
		)
	);

create policy "announcement_reactions_insert" on announcement_reactions for insert
	with check (
		profile_id = auth.uid()
		and exists (
			select 1 from announcements a
			where a.id = announcement_reactions.announcement_id
			and a.restaurant_id = public.current_restaurant_id()
		)
	);

create policy "announcement_reactions_delete" on announcement_reactions for delete
	using (profile_id = auth.uid());

-- ---------- Comments (self-referencing for one level of replies) ----------

create table announcement_comments (
	id uuid primary key default gen_random_uuid(),
	announcement_id uuid not null references announcements (id) on delete cascade,
	parent_comment_id uuid references announcement_comments (id) on delete cascade,
	profile_id uuid not null references profiles (id),
	body text not null,
	created_at timestamptz not null default now()
);

alter table announcement_comments enable row level security;

create policy "announcement_comments_select" on announcement_comments for select
	using (
		exists (
			select 1 from announcements a
			where a.id = announcement_comments.announcement_id
			and a.restaurant_id = public.current_restaurant_id()
		)
	);

create policy "announcement_comments_insert" on announcement_comments for insert
	with check (
		profile_id = auth.uid()
		and exists (
			select 1 from announcements a
			where a.id = announcement_comments.announcement_id
			and a.restaurant_id = public.current_restaurant_id()
		)
	);

create policy "announcement_comments_delete" on announcement_comments for delete
	using (
		profile_id = auth.uid()
		or exists (
			select 1 from announcements a
			where a.id = announcement_comments.announcement_id
			and a.restaurant_id = public.current_restaurant_id()
			and public.is_manager_or_above()
		)
	);
