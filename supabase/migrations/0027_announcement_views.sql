-- Tracks who has actually seen a post (visible on screen for a couple of
-- seconds, or acknowledged via the urgent popup's "Got it") so the feed can
-- show a seen-by count/eye icon per announcement.

create table announcement_views (
	id uuid primary key default gen_random_uuid(),
	announcement_id uuid not null references announcements (id) on delete cascade,
	profile_id uuid not null references profiles (id) on delete cascade,
	seen_at timestamptz not null default now(),
	unique (announcement_id, profile_id)
);

alter table announcement_views enable row level security;

create policy "announcement_views_select" on announcement_views for select
	using (
		exists (
			select 1 from announcements a
			where a.id = announcement_views.announcement_id
			and a.restaurant_id = public.current_restaurant_id()
		)
	);

create policy "announcement_views_insert" on announcement_views for insert
	with check (
		profile_id = auth.uid()
		and exists (
			select 1 from announcements a
			where a.id = announcement_views.announcement_id
			and a.restaurant_id = public.current_restaurant_id()
		)
	);
