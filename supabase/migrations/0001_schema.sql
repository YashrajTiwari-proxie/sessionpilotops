-- SessionPilot OPS - core schema
-- Run in order: 0001_schema.sql -> 0002_rls_policies.sql -> 0003_storage.sql

create extension if not exists "pgcrypto";

-- ---------- Enums ----------

create type role as enum ('owner', 'ops_manager', 'manager', 'supervisor', 'employee');
create type employment_status as enum ('active', 'on_leave', 'terminated');
create type branch_area_type as enum ('kitchen', 'storage', 'dining', 'bar');

create type checklist_type as enum (
	'opening', 'closing', 'kitchen', 'bar', 'cleaning', 'bathroom', 'dining_area', 'delivery_area', 'custom'
);
create type checklist_item_type as enum (
	'yes_no', 'pass_fail', 'number', 'temperature', 'text', 'image', 'video', 'signature'
);
create type run_status as enum ('pending', 'completed', 'overdue');

create type task_priority as enum ('low', 'medium', 'high', 'urgent');
create type task_status as enum ('pending', 'completed', 'overdue');

create type temperature_area as enum ('freezer', 'fridge', 'cooked_food', 'oil');
create type inventory_category as enum ('ingredient', 'packaging', 'consumable', 'chemical');
create type inventory_transaction_type as enum ('purchase', 'use', 'waste', 'adjust');

create type attendance_method as enum ('gps', 'qr', 'nfc', 'pin');
create type attendance_status as enum ('normal', 'late', 'early_leave');
create type leave_status as enum ('pending', 'approved', 'rejected');

-- ---------- Core tenancy ----------

create table restaurants (
	id uuid primary key default gen_random_uuid(),
	owner_id uuid not null references auth.users (id) on delete cascade,
	name text not null,
	created_at timestamptz not null default now()
);

create table branches (
	id uuid primary key default gen_random_uuid(),
	restaurant_id uuid not null references restaurants (id) on delete cascade,
	name text not null,
	address text,
	gps_lat double precision,
	gps_lng double precision,
	created_at timestamptz not null default now()
);

create table branch_areas (
	id uuid primary key default gen_random_uuid(),
	branch_id uuid not null references branches (id) on delete cascade,
	type branch_area_type not null,
	name text not null
);

create table profiles (
	id uuid primary key references auth.users (id) on delete cascade,
	restaurant_id uuid references restaurants (id) on delete cascade,
	branch_id uuid references branches (id) on delete set null,
	full_name text not null,
	role role not null default 'employee',
	employee_code text,
	phone text,
	avatar_url text,
	employment_status employment_status not null default 'active',
	created_at timestamptz not null default now()
);

create table employee_documents (
	id uuid primary key default gen_random_uuid(),
	profile_id uuid not null references profiles (id) on delete cascade,
	doc_type text not null,
	file_path text not null,
	uploaded_at timestamptz not null default now()
);

-- ---------- Checklists ----------

create table checklists (
	id uuid primary key default gen_random_uuid(),
	branch_id uuid not null references branches (id) on delete cascade,
	title text not null,
	type checklist_type not null default 'custom',
	created_by uuid not null references profiles (id),
	created_at timestamptz not null default now()
);

create table checklist_items (
	id uuid primary key default gen_random_uuid(),
	checklist_id uuid not null references checklists (id) on delete cascade,
	label text not null,
	item_type checklist_item_type not null,
	sort_order int not null default 0
);

create table checklist_runs (
	id uuid primary key default gen_random_uuid(),
	checklist_id uuid not null references checklists (id) on delete cascade,
	branch_id uuid not null references branches (id) on delete cascade,
	assigned_to uuid references profiles (id) on delete set null,
	status run_status not null default 'pending',
	due_at timestamptz,
	completed_at timestamptz,
	created_at timestamptz not null default now()
);

create table checklist_responses (
	id uuid primary key default gen_random_uuid(),
	run_id uuid not null references checklist_runs (id) on delete cascade,
	item_id uuid not null references checklist_items (id) on delete cascade,
	value_json jsonb not null default '{}'::jsonb,
	photo_path text
);

-- ---------- SOPs ----------

create table sops (
	id uuid primary key default gen_random_uuid(),
	restaurant_id uuid not null references restaurants (id) on delete cascade,
	title text not null,
	description text,
	version int not null default 1,
	attachments jsonb not null default '[]'::jsonb,
	created_by uuid not null references profiles (id),
	created_at timestamptz not null default now()
);

create table sop_acknowledgements (
	id uuid primary key default gen_random_uuid(),
	sop_id uuid not null references sops (id) on delete cascade,
	profile_id uuid not null references profiles (id) on delete cascade,
	acknowledged_at timestamptz not null default now(),
	unique (sop_id, profile_id)
);

-- ---------- Tasks ----------

create table tasks (
	id uuid primary key default gen_random_uuid(),
	restaurant_id uuid not null references restaurants (id) on delete cascade,
	branch_id uuid references branches (id) on delete cascade,
	title text not null,
	description text,
	assigned_to uuid references profiles (id) on delete set null,
	priority task_priority not null default 'medium',
	deadline timestamptz,
	recurring_rule text,
	category text,
	status task_status not null default 'pending',
	photo_path text,
	created_by uuid not null references profiles (id),
	created_at timestamptz not null default now()
);

-- ---------- Food safety ----------

create table temperature_logs (
	id uuid primary key default gen_random_uuid(),
	branch_id uuid not null references branches (id) on delete cascade,
	area temperature_area not null,
	value_c numeric not null,
	recorded_by uuid not null references profiles (id),
	is_critical boolean not null default false,
	created_at timestamptz not null default now()
);

-- ---------- Inventory & waste ----------

create table inventory_items (
	id uuid primary key default gen_random_uuid(),
	branch_id uuid not null references branches (id) on delete cascade,
	name text not null,
	category inventory_category not null,
	current_stock numeric not null default 0,
	min_stock numeric not null default 0,
	unit text not null default 'unit',
	expiry_date date,
	supplier text,
	batch_number text,
	created_at timestamptz not null default now()
);

create table inventory_transactions (
	id uuid primary key default gen_random_uuid(),
	item_id uuid not null references inventory_items (id) on delete cascade,
	type inventory_transaction_type not null,
	quantity numeric not null,
	created_by uuid not null references profiles (id),
	created_at timestamptz not null default now()
);

create table waste_logs (
	id uuid primary key default gen_random_uuid(),
	branch_id uuid not null references branches (id) on delete cascade,
	item_id uuid references inventory_items (id) on delete set null,
	reason text not null,
	weight_kg numeric not null default 0,
	cost numeric,
	employee_id uuid not null references profiles (id),
	photo_path text,
	created_at timestamptz not null default now()
);

-- ---------- Attendance & scheduling ----------

create table attendance (
	id uuid primary key default gen_random_uuid(),
	profile_id uuid not null references profiles (id) on delete cascade,
	branch_id uuid not null references branches (id) on delete cascade,
	clock_in timestamptz not null default now(),
	clock_out timestamptz,
	method attendance_method not null default 'pin',
	status attendance_status not null default 'normal'
);

create table shifts (
	id uuid primary key default gen_random_uuid(),
	branch_id uuid not null references branches (id) on delete cascade,
	profile_id uuid not null references profiles (id) on delete cascade,
	position text not null,
	station text,
	start_time timestamptz not null,
	end_time timestamptz not null,
	status text not null default 'scheduled'
);

create table leave_requests (
	id uuid primary key default gen_random_uuid(),
	profile_id uuid not null references profiles (id) on delete cascade,
	type text not null,
	start_date date not null,
	end_date date not null,
	status leave_status not null default 'pending',
	approved_by uuid references profiles (id),
	created_at timestamptz not null default now()
);

-- ---------- AI summaries ----------

create table ai_summaries (
	id uuid primary key default gen_random_uuid(),
	restaurant_id uuid not null references restaurants (id) on delete cascade,
	period_start date not null,
	period_end date not null,
	content text not null,
	generated_at timestamptz not null default now()
);

-- ---------- New-user provisioning ----------
-- Self-serve owner signup creates its own restaurant. Any other signup
-- (invited employee) expects restaurant_id/branch_id/role in user metadata,
-- normally set server-side by an admin/manager action using the service role.

create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
	meta jsonb := new.raw_user_meta_data;
	new_restaurant_id uuid;
begin
	if coalesce(meta ->> 'signup_type', '') = 'owner' then
		insert into public.restaurants (owner_id, name)
		values (new.id, coalesce(meta ->> 'restaurant_name', 'My Restaurant'))
		returning id into new_restaurant_id;

		insert into public.profiles (id, restaurant_id, branch_id, full_name, role, employment_status)
		values (new.id, new_restaurant_id, null, coalesce(meta ->> 'full_name', new.email), 'owner', 'active');
	else
		insert into public.profiles (id, restaurant_id, branch_id, full_name, role, employment_status)
		values (
			new.id,
			nullif(meta ->> 'restaurant_id', '')::uuid,
			nullif(meta ->> 'branch_id', '')::uuid,
			coalesce(meta ->> 'full_name', new.email),
			coalesce(meta ->> 'role', 'employee')::role,
			'active'
		);
	end if;
	return new;
end;
$$;

create trigger on_auth_user_created
after insert on auth.users
for each row execute function public.handle_new_user();
