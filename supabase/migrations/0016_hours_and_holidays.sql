-- Branch operating hours (per weekday) and holidays (closed / half day /
-- custom hours), so the shift planner can show them and help avoid
-- scheduling outside business hours or over a closure.

create table branch_hours (
	branch_id uuid not null references branches (id) on delete cascade,
	day_of_week smallint not null check (day_of_week between 0 and 6), -- 0 = Sunday .. 6 = Saturday
	is_closed boolean not null default false,
	open_time time,
	close_time time,
	primary key (branch_id, day_of_week)
);

alter table branch_hours enable row level security;

create policy "branch_hours_select" on branch_hours for select
	using (public.branch_in_current_restaurant(branch_id));

create policy "branch_hours_write" on branch_hours for all
	using (public.branch_in_current_restaurant(branch_id) and public.is_manager_or_above())
	with check (public.branch_in_current_restaurant(branch_id) and public.is_manager_or_above());

create type holiday_type as enum ('closed', 'half_day', 'custom_hours');

create table holidays (
	id uuid primary key default gen_random_uuid(),
	restaurant_id uuid not null references restaurants (id) on delete cascade,
	branch_id uuid references branches (id) on delete cascade, -- null = applies to every branch
	date date not null,
	name text not null,
	type holiday_type not null default 'closed',
	custom_open_time time,
	custom_close_time time,
	created_by uuid references profiles (id),
	created_at timestamptz not null default now()
);

create index holidays_restaurant_date_idx on holidays (restaurant_id, date);

alter table holidays enable row level security;

create policy "holidays_select" on holidays for select
	using (restaurant_id = public.current_restaurant_id());

create policy "holidays_write" on holidays for all
	using (restaurant_id = public.current_restaurant_id() and public.is_manager_or_above())
	with check (restaurant_id = public.current_restaurant_id() and public.is_manager_or_above());
