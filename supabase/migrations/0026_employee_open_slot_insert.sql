-- Employees now see a dynamic grid of every possible open-slot time window
-- for their branch (computed client/server-side from open hours + the
-- configured slot duration), not just windows a manager already generated.
-- Tapping "+" on a window that has no shift_requirements row yet needs to be
-- able to create one on the fly. Scope this narrowly: only a generic
-- (job_role_id is null, count_needed = 1) row for the requester's own
-- branch - real staffing requirements with an actual job role still require
-- is_manager_or_above() via the existing shift_requirements_write policy.

create policy "shift_requirements_employee_open_slot_insert" on shift_requirements for insert
	with check (
		job_role_id is null
		and count_needed = 1
		and branch_id = (select branch_id from public.profiles where id = auth.uid())
	);
