-- Named subscription tiers a restaurant can be on. A tier is just a reusable
-- default feature set the super admin defines once - assigning a restaurant
-- to a tier seeds sensible defaults, but restaurant_feature_flags (already
-- super-admin-writable per-restaurant) still wins when both specify a key,
-- so per-restaurant fine-tuning on top of a tier keeps working exactly as
-- before.

create table plan_tiers (
	id uuid primary key default gen_random_uuid(),
	name text not null unique,
	sort_order int not null default 0,
	created_at timestamptz not null default now()
);

create table plan_tier_features (
	plan_tier_id uuid not null references plan_tiers (id) on delete cascade,
	feature_key text not null,
	enabled boolean not null default true,
	primary key (plan_tier_id, feature_key)
);

alter table restaurants add column plan_tier_id uuid references plan_tiers (id);

alter table plan_tiers enable row level security;
alter table plan_tier_features enable row level security;

-- Every signed-in user can read tier names/feature sets (needed to show "you're
-- on the Light plan" and to resolve feature flags for their own restaurant);
-- only the super admin can create/edit tiers.
create policy "plan_tiers_select" on plan_tiers for select using (true);

create policy "plan_tiers_super_admin_write" on plan_tiers for all
	using (public.is_super_admin())
	with check (public.is_super_admin());

create policy "plan_tier_features_select" on plan_tier_features for select using (true);

create policy "plan_tier_features_super_admin_write" on plan_tier_features for all
	using (public.is_super_admin())
	with check (public.is_super_admin());

-- Seed the two tiers requested up front. A third tier can be added later
-- from /admin/plans with no code changes.
insert into plan_tiers (name, sort_order) values ('Light', 1), ('Standard', 2);

insert into plan_tier_features (plan_tier_id, feature_key, enabled)
select t.id, k.key, k.enabled
from plan_tiers t
cross join (
	values
		('announcements', true),
		('chat', true),
		('attendance', true),
		('my_shifts', true),
		('schedule', false),
		('checklists', false),
		('tasks', false),
		('sops', false),
		('food_safety', false),
		('inventory', false),
		('incidents', false),
		('payroll', false),
		('employees', false),
		('roles', false),
		('training', false)
) as k (key, enabled)
where t.name = 'Light';

insert into plan_tier_features (plan_tier_id, feature_key, enabled)
select t.id, k.key, true
from plan_tiers t
cross join (
	values
		('checklists'), ('tasks'), ('sops'), ('food_safety'), ('inventory'), ('incidents'),
		('attendance'), ('payroll'), ('schedule'), ('my_shifts'), ('employees'), ('roles'),
		('training'), ('chat'), ('announcements')
) as k (key)
where t.name = 'Standard';

-- Every existing restaurant already has restaurant_feature_flags rows for
-- every key (all enabled), so defaulting them to Standard here changes
-- nothing about what they can see - it just gives every restaurant a defined
-- tier going forward instead of leaving plan_tier_id null.
update restaurants set plan_tier_id = (select id from plan_tiers where name = 'Standard');
