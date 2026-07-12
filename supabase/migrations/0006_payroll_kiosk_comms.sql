-- Payroll fields, kiosk clock-in, announcements, and incident reporting.
-- Run after 0001-0005.

-- ---------- Payroll / hours ----------

alter table profiles add column hourly_rate numeric;
alter table profiles add column pin_code text;

-- PINs are entered on a shared kiosk, so they must be unique within a restaurant
create unique index profiles_pin_unique_per_restaurant
	on profiles (restaurant_id, pin_code)
	where pin_code is not null;

-- ---------- Kiosk ----------
-- Each branch gets an unguessable token; the public kiosk URL embeds it.
-- The kiosk page runs server-side with the service role after validating the token,
-- so no RLS policy grants anonymous access to anything.

alter table branches add column kiosk_token uuid not null default gen_random_uuid();

-- ---------- Announcements ----------

create table announcements (
	id uuid primary key default gen_random_uuid(),
	restaurant_id uuid not null references restaurants (id) on delete cascade,
	title text not null,
	body text,
	pinned boolean not null default false,
	created_by uuid not null references profiles (id),
	created_at timestamptz not null default now()
);

alter table announcements enable row level security;

create policy "announcements_select" on announcements for select
	using (restaurant_id = public.current_restaurant_id());

create policy "announcements_write" on announcements for all
	using (restaurant_id = public.current_restaurant_id() and public.is_manager_or_above())
	with check (restaurant_id = public.current_restaurant_id() and public.is_manager_or_above());

-- ---------- Incidents ----------

create type incident_type as enum ('incident', 'near_miss', 'customer_complaint', 'equipment_failure', 'food_contamination');
create type incident_severity as enum ('low', 'medium', 'high');
create type incident_status as enum ('open', 'in_review', 'resolved');

create table incidents (
	id uuid primary key default gen_random_uuid(),
	restaurant_id uuid not null references restaurants (id) on delete cascade,
	branch_id uuid references branches (id) on delete set null,
	type incident_type not null default 'incident',
	severity incident_severity not null default 'medium',
	status incident_status not null default 'open',
	description text not null,
	photo_path text,
	reported_by uuid not null references profiles (id),
	assigned_to uuid references profiles (id) on delete set null,
	created_at timestamptz not null default now(),
	resolved_at timestamptz
);

alter table incidents enable row level security;

create policy "incidents_select" on incidents for select
	using (
		reported_by = auth.uid()
		or (restaurant_id = public.current_restaurant_id() and public.is_supervisor_or_above())
	);

create policy "incidents_insert" on incidents for insert
	with check (reported_by = auth.uid() and restaurant_id = public.current_restaurant_id());

create policy "incidents_update" on incidents for update
	using (restaurant_id = public.current_restaurant_id() and public.is_supervisor_or_above())
	with check (restaurant_id = public.current_restaurant_id());

-- ---------- Incident photos bucket ----------

insert into storage.buckets (id, name, public)
values ('incident-photos', 'incident-photos', false)
on conflict (id) do nothing;

create policy "incident_photos_select" on storage.objects for select
	using (
		bucket_id = 'incident-photos'
		and (storage.foldername(name)) [1] = public.current_restaurant_id()::text
	);

create policy "incident_photos_insert" on storage.objects for insert
	with check (
		bucket_id = 'incident-photos'
		and (storage.foldername(name)) [1] = public.current_restaurant_id()::text
	);
