-- Generic (role-less) open slots are gone: every requestable shift is now a
-- real role requirement a manager/owner added. The employee INSERT policy
-- from 0026 existed only to let the my-shifts page create a generic slot on
-- the fly - that code path no longer exists, so the permission it granted is
-- now just unused attack surface. Drop it; shift_requirements_write (manager
-- or above) remains the only way to create a requirement.

drop policy if exists "shift_requirements_employee_open_slot_insert" on shift_requirements;
