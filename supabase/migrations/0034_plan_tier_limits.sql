-- Per-tier branch/employee limits, a new Pro tier, and a per-restaurant
-- branch_limit override (mirrors the existing employee_limit override on
-- restaurants). null = unlimited at every layer.

alter table plan_tiers add column branch_limit int, add column employee_limit int;
alter table restaurants add column branch_limit int;

update plan_tiers set branch_limit = 2, employee_limit = 15 where name = 'Light';
update plan_tiers set branch_limit = 5, employee_limit = 30 where name = 'Standard';

insert into plan_tiers (name, sort_order, branch_limit, employee_limit)
select 'Pro', coalesce((select max(sort_order) + 1 from plan_tiers), 0), null, 100
where not exists (select 1 from plan_tiers where name = 'Pro');

insert into plan_tier_features (plan_tier_id, feature_key, enabled)
select (select id from plan_tiers where name = 'Pro'), key, true
from unnest(array[
	'checklists', 'tasks', 'sops', 'food_safety', 'inventory', 'incidents',
	'attendance', 'payroll', 'schedule', 'my_shifts', 'employees', 'roles',
	'training', 'chat', 'announcements', 'contract_maker'
]) as key
where not exists (
	select 1 from plan_tier_features
	where plan_tier_id = (select id from plan_tiers where name = 'Pro') and feature_key = key
);
