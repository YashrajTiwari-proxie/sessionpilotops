-- Contract Maker: employee employment agreements, gated by the
-- 'contract_maker' feature flag (defaults off, unlike every other feature).
-- Field data is stored as jsonb rather than individual columns because
-- different agreement types (only HRF Sweden for now, more later) need
-- different field sets - a new type shouldn't require a schema migration.
--
-- employee_contract_profiles holds the live, editable data per employee.
-- employee_contracts is the versioned, generated-document history: each
-- generation freezes a data_snapshot so a later edit never rewrites a
-- document that's already been signed, mirroring the existing `contracts`
-- (restaurant license) versioning pattern in 0021_contracts.sql.

create table employee_contract_profiles (
	profile_id uuid primary key references profiles (id) on delete cascade,
	restaurant_id uuid not null references restaurants (id) on delete cascade,
	agreement_type text not null,
	data jsonb not null default '{}'::jsonb,
	updated_at timestamptz not null default now(),
	updated_by uuid references profiles (id)
);

create index employee_contract_profiles_restaurant_idx on employee_contract_profiles (restaurant_id);

create table employee_contracts (
	id uuid primary key default gen_random_uuid(),
	profile_id uuid not null references profiles (id) on delete cascade,
	restaurant_id uuid not null references restaurants (id) on delete cascade,
	agreement_type text not null,
	version int not null,
	status text not null default 'active' check (status in ('active', 'superseded')),
	data_snapshot jsonb not null default '{}'::jsonb,
	generated_at timestamptz not null default now(),
	generated_by uuid references profiles (id),
	unique (profile_id, version)
);

create index employee_contracts_profile_idx on employee_contracts (profile_id, version desc);

alter table employee_contract_profiles enable row level security;
alter table employee_contracts enable row level security;

create policy "employee_contract_profiles_select" on employee_contract_profiles for select
	using (
		restaurant_id = public.current_restaurant_id()
		and (public.is_manager_or_above() or profile_id = auth.uid())
	);

create policy "employee_contract_profiles_write" on employee_contract_profiles for all
	using (restaurant_id = public.current_restaurant_id() and public.is_manager_or_above())
	with check (restaurant_id = public.current_restaurant_id() and public.is_manager_or_above());

create policy "employee_contracts_select" on employee_contracts for select
	using (
		restaurant_id = public.current_restaurant_id()
		and (public.is_manager_or_above() or profile_id = auth.uid())
	);

create policy "employee_contracts_write" on employee_contracts for all
	using (restaurant_id = public.current_restaurant_id() and public.is_manager_or_above())
	with check (restaurant_id = public.current_restaurant_id() and public.is_manager_or_above());
