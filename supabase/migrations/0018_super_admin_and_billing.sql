-- Super Admin: a small number of SessionPilot-owned accounts (not tied to
-- any restaurant) that run the /admin portal - onboarding, billing setup,
-- feature flags, locking. Independent of `is_platform_admin` (0014), which
-- is a different, read-only, restaurant-linked concern.

alter table profiles add column is_super_admin boolean not null default false;

create or replace function public.is_super_admin()
returns boolean
language sql
security definer
stable
set search_path = public
as $$
	select coalesce((select is_super_admin from public.profiles where id = auth.uid()), false);
$$;

create policy "profiles_super_admin_select" on profiles for select using (public.is_super_admin());
create policy "profiles_super_admin_update" on profiles for update
	using (public.is_super_admin())
	with check (public.is_super_admin());

-- ---------- SessionPilot's own legal/bank details, used on invoices ----------

create table company_settings (
	id uuid primary key default gen_random_uuid(),
	legal_name text not null default 'SessionPilot B.V.',
	address_line1 text,
	address_line2 text,
	postal_code text,
	city text,
	country text not null default 'NL',
	kvk_number text,
	vat_number text,
	bank_name text,
	iban text,
	bic text,
	email text,
	phone text,
	updated_at timestamptz not null default now()
);

-- Enforce a single row - any insert past the first violates this unique index.
create unique index company_settings_single_row_idx on company_settings ((true));

insert into company_settings (legal_name, country) values ('SessionPilot B.V.', 'NL');

alter table company_settings enable row level security;

create policy "company_settings_super_admin_all" on company_settings for all
	using (public.is_super_admin())
	with check (public.is_super_admin());

-- ---------- Per-restaurant legal, billing and locale setup ----------

alter table restaurants
	add column country text check (country in ('SE', 'NL')),
	add column legal_name text,
	add column org_number text,
	add column kvk_number text,
	add column currency text not null default 'SEK' check (currency in ('SEK', 'EUR')),
	add column time_format text not null default '24h' check (time_format in ('24h', '12h')),
	add column is_locked boolean not null default false,
	add column locked_at timestamptz,
	add column locked_reason text,
	add column plan_price_amount numeric(10, 2),
	add column plan_price_period text check (plan_price_period in ('monthly', 'annual')),
	add column billing_frequency text check (billing_frequency in ('monthly', 'annual')),
	add column commitment_months int,
	add column commitment_start_date date;

create policy "restaurants_super_admin_all" on restaurants for all
	using (public.is_super_admin())
	with check (public.is_super_admin());

-- ---------- Per-restaurant feature flags (scheduling, shifts, time clocking, ...) ----------

create table restaurant_feature_flags (
	restaurant_id uuid not null references restaurants (id) on delete cascade,
	feature_key text not null,
	enabled boolean not null default true,
	primary key (restaurant_id, feature_key)
);

alter table restaurant_feature_flags enable row level security;

create policy "restaurant_feature_flags_select_own" on restaurant_feature_flags for select
	using (restaurant_id = public.current_restaurant_id());

create policy "restaurant_feature_flags_super_admin_all" on restaurant_feature_flags for all
	using (public.is_super_admin())
	with check (public.is_super_admin());

-- Backfill: every existing restaurant gets every known feature enabled by default.
insert into restaurant_feature_flags (restaurant_id, feature_key, enabled)
select r.id, k.key, true
from restaurants r
cross join (
	values
		('checklists'), ('tasks'), ('sops'), ('food_safety'), ('inventory'), ('incidents'),
		('attendance'), ('payroll'), ('schedule'), ('employees'), ('roles'), ('training'),
		('chat'), ('announcements')
) as k (key)
on conflict (restaurant_id, feature_key) do nothing;

-- ---------- Billing plan change history ----------

create table restaurant_plan_history (
	id uuid primary key default gen_random_uuid(),
	restaurant_id uuid not null references restaurants (id) on delete cascade,
	plan_price_amount numeric(10, 2),
	plan_price_period text,
	billing_frequency text,
	commitment_months int,
	commitment_start_date date,
	currency text,
	changed_by uuid references profiles (id),
	changed_at timestamptz not null default now(),
	note text
);

create index restaurant_plan_history_restaurant_idx on restaurant_plan_history (restaurant_id, changed_at desc);

alter table restaurant_plan_history enable row level security;

create policy "restaurant_plan_history_select_own" on restaurant_plan_history for select
	using (restaurant_id = public.current_restaurant_id());

create policy "restaurant_plan_history_super_admin_all" on restaurant_plan_history for all
	using (public.is_super_admin())
	with check (public.is_super_admin());
