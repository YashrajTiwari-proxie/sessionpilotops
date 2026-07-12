-- Lets any team member flag a missing or wasted item; a manager marks it
-- completed once restocked. Mirrors the shift_requests self-insert +
-- manager-update pattern. Visible restaurant-wide (like inventory_items/
-- waste_logs) so nobody duplicates a request for the same item.

create type inventory_request_reason as enum ('missing', 'wasted', 'other');
create type inventory_request_status as enum ('pending', 'completed');

create table inventory_requests (
	id uuid primary key default gen_random_uuid(),
	restaurant_id uuid not null references restaurants (id) on delete cascade,
	branch_id uuid references branches (id) on delete set null,
	item_name text not null,
	quantity numeric not null,
	unit text not null default 'kg',
	reason inventory_request_reason not null default 'missing',
	note text,
	status inventory_request_status not null default 'pending',
	requested_by uuid not null references profiles (id),
	requested_at timestamptz not null default now(),
	completed_by uuid references profiles (id),
	completed_at timestamptz
);

create index inventory_requests_restaurant_idx on inventory_requests (restaurant_id);

alter table inventory_requests enable row level security;

create policy "inventory_requests_select" on inventory_requests for select
	using (restaurant_id = public.current_restaurant_id());

create policy "inventory_requests_insert" on inventory_requests for insert
	with check (restaurant_id = public.current_restaurant_id() and requested_by = auth.uid());

create policy "inventory_requests_update" on inventory_requests for update
	using (restaurant_id = public.current_restaurant_id() and public.is_manager_or_above());

create policy "inventory_requests_platform_admin_select" on inventory_requests for select using (public.is_platform_admin());
