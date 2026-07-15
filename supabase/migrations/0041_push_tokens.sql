-- Device push tokens (FCM for Android, APNs for iOS) registered by the Tauri
-- mobile app, one row per device so a user's phone and tablet can both
-- receive pushes. Read by the push-dispatch edge function via the
-- service-role key (bypasses RLS) - the policies below only govern what a
-- signed-in device can do to its own rows.

create type push_platform as enum ('ios', 'android');

create table push_tokens (
	id uuid primary key default gen_random_uuid(),
	profile_id uuid not null references profiles (id) on delete cascade,
	platform push_platform not null,
	token text not null,
	updated_at timestamptz not null default now(),
	unique (profile_id, token)
);

create index push_tokens_profile_idx on push_tokens (profile_id);

alter table push_tokens enable row level security;

create policy "push_tokens_select" on push_tokens for select
	using (profile_id = auth.uid());

create policy "push_tokens_insert" on push_tokens for insert
	with check (profile_id = auth.uid());

create policy "push_tokens_update" on push_tokens for update
	using (profile_id = auth.uid())
	with check (profile_id = auth.uid());

create policy "push_tokens_delete" on push_tokens for delete
	using (profile_id = auth.uid());
