-- Employees are now onboarded with a full name + password (no email collected),
-- and log in using their employee code instead. That makes employee_code a
-- real login identifier, not just a display label, so it needs to be unique
-- within a restaurant. One pre-existing duplicate needs fixing first (both
-- Aman and Proxie on the Rooh demo account ended up with "EMP-0003" from
-- manual seeding) or the constraint below fails to apply.

update profiles set employee_code = 'EMP-0004'
where employee_code = 'EMP-0003'
and full_name = 'Proxie'
and restaurant_id = '072a774a-2d44-4194-bd74-eae0f39b6989';

alter table profiles add constraint profiles_restaurant_employee_code_unique unique (restaurant_id, employee_code);
