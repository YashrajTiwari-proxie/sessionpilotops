-- One row per restaurant: the shared color/field template every employee's
-- ID-style card is rendered with. Owner/manager configure it once from the
-- employees list; the card itself shows on each employee's profile page.

create table employee_card_settings (
	restaurant_id uuid primary key references restaurants (id) on delete cascade,
	color text not null default '#f48d16',
	show_role boolean not null default true,
	show_branch boolean not null default true,
	show_phone boolean not null default true,
	show_email boolean not null default true,
	show_employee_code boolean not null default true,
	updated_at timestamptz not null default now(),
	updated_by uuid references profiles (id)
);

alter table employee_card_settings enable row level security;

create policy "employee_card_settings_select" on employee_card_settings for select
	using (restaurant_id = public.current_restaurant_id());

create policy "employee_card_settings_write" on employee_card_settings for all
	using (restaurant_id = public.current_restaurant_id() and public.is_manager_or_above())
	with check (restaurant_id = public.current_restaurant_id() and public.is_manager_or_above());

create policy "employee_card_settings_platform_admin_select" on employee_card_settings for select using (public.is_platform_admin());
