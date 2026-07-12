-- Row Level Security. Helper functions are SECURITY DEFINER so they can read
-- the caller's own profile without triggering recursive RLS evaluation.

create or replace function public.current_restaurant_id()
returns uuid
language sql
security definer
stable
set search_path = public
as $$
	select restaurant_id from public.profiles where id = auth.uid();
$$;

create or replace function public.current_role()
returns role
language sql
security definer
stable
set search_path = public
as $$
	select role from public.profiles where id = auth.uid();
$$;

create or replace function public.is_manager_or_above()
returns boolean
language sql
security definer
stable
set search_path = public
as $$
	select public.current_role() in ('owner', 'ops_manager', 'manager');
$$;

create or replace function public.is_supervisor_or_above()
returns boolean
language sql
security definer
stable
set search_path = public
as $$
	select public.current_role() in ('owner', 'ops_manager', 'manager', 'supervisor');
$$;

-- branch -> restaurant membership check, used by policies on branch-scoped tables
create or replace function public.branch_in_current_restaurant(b_id uuid)
returns boolean
language sql
security definer
stable
set search_path = public
as $$
	select exists (
		select 1 from public.branches where id = b_id and restaurant_id = public.current_restaurant_id()
	);
$$;

alter table restaurants enable row level security;
alter table branches enable row level security;
alter table branch_areas enable row level security;
alter table profiles enable row level security;
alter table employee_documents enable row level security;
alter table checklists enable row level security;
alter table checklist_items enable row level security;
alter table checklist_runs enable row level security;
alter table checklist_responses enable row level security;
alter table sops enable row level security;
alter table sop_acknowledgements enable row level security;
alter table tasks enable row level security;
alter table temperature_logs enable row level security;
alter table inventory_items enable row level security;
alter table inventory_transactions enable row level security;
alter table waste_logs enable row level security;
alter table attendance enable row level security;
alter table shifts enable row level security;
alter table leave_requests enable row level security;
alter table ai_summaries enable row level security;

-- ---------- restaurants ----------

create policy "restaurants_select" on restaurants for select
	using (id = public.current_restaurant_id() or owner_id = auth.uid());

create policy "restaurants_update" on restaurants for update
	using (owner_id = auth.uid());

create policy "restaurants_delete" on restaurants for delete
	using (owner_id = auth.uid());

-- ---------- branches / branch_areas ----------

create policy "branches_select" on branches for select
	using (restaurant_id = public.current_restaurant_id());

create policy "branches_write" on branches for all
	using (restaurant_id = public.current_restaurant_id() and public.is_manager_or_above())
	with check (restaurant_id = public.current_restaurant_id() and public.is_manager_or_above());

create policy "branch_areas_select" on branch_areas for select
	using (public.branch_in_current_restaurant(branch_id));

create policy "branch_areas_write" on branch_areas for all
	using (public.branch_in_current_restaurant(branch_id) and public.is_manager_or_above())
	with check (public.branch_in_current_restaurant(branch_id) and public.is_manager_or_above());

-- ---------- profiles ----------

create policy "profiles_select" on profiles for select
	using (id = auth.uid() or restaurant_id = public.current_restaurant_id());

create policy "profiles_update_self" on profiles for update
	using (id = auth.uid())
	with check (id = auth.uid());

create policy "profiles_update_manager" on profiles for update
	using (restaurant_id = public.current_restaurant_id() and public.is_manager_or_above())
	with check (restaurant_id = public.current_restaurant_id() and public.is_manager_or_above());

create policy "profiles_delete_manager" on profiles for delete
	using (restaurant_id = public.current_restaurant_id() and public.is_manager_or_above());

-- ---------- employee_documents ----------

create policy "employee_documents_select" on employee_documents for select
	using (
		profile_id = auth.uid()
		or exists (
			select 1 from public.profiles p
			where p.id = employee_documents.profile_id and p.restaurant_id = public.current_restaurant_id()
		)
	);

create policy "employee_documents_insert" on employee_documents for insert
	with check (
		profile_id = auth.uid()
		or (public.is_manager_or_above() and exists (
			select 1 from public.profiles p
			where p.id = employee_documents.profile_id and p.restaurant_id = public.current_restaurant_id()
		))
	);

create policy "employee_documents_delete" on employee_documents for delete
	using (public.is_manager_or_above());

-- ---------- checklists ----------

create policy "checklists_select" on checklists for select
	using (public.branch_in_current_restaurant(branch_id));

create policy "checklists_write" on checklists for all
	using (public.branch_in_current_restaurant(branch_id) and public.is_manager_or_above())
	with check (public.branch_in_current_restaurant(branch_id) and public.is_manager_or_above());

create policy "checklist_items_select" on checklist_items for select
	using (exists (select 1 from public.checklists c where c.id = checklist_items.checklist_id and public.branch_in_current_restaurant(c.branch_id)));

create policy "checklist_items_write" on checklist_items for all
	using (
		public.is_manager_or_above()
		and exists (select 1 from public.checklists c where c.id = checklist_items.checklist_id and public.branch_in_current_restaurant(c.branch_id))
	)
	with check (
		public.is_manager_or_above()
		and exists (select 1 from public.checklists c where c.id = checklist_items.checklist_id and public.branch_in_current_restaurant(c.branch_id))
	);

create policy "checklist_runs_select" on checklist_runs for select
	using (public.branch_in_current_restaurant(branch_id));

create policy "checklist_runs_insert" on checklist_runs for insert
	with check (public.branch_in_current_restaurant(branch_id) and public.is_manager_or_above());

create policy "checklist_runs_update" on checklist_runs for update
	using (public.branch_in_current_restaurant(branch_id) and (assigned_to = auth.uid() or public.is_supervisor_or_above()))
	with check (public.branch_in_current_restaurant(branch_id));

create policy "checklist_responses_select" on checklist_responses for select
	using (exists (select 1 from public.checklist_runs r where r.id = checklist_responses.run_id and public.branch_in_current_restaurant(r.branch_id)));

create policy "checklist_responses_write" on checklist_responses for all
	using (
		exists (
			select 1 from public.checklist_runs r
			where r.id = checklist_responses.run_id
			and (r.assigned_to = auth.uid() or public.is_supervisor_or_above())
		)
	)
	with check (
		exists (
			select 1 from public.checklist_runs r
			where r.id = checklist_responses.run_id
			and (r.assigned_to = auth.uid() or public.is_supervisor_or_above())
		)
	);

-- ---------- SOPs ----------

create policy "sops_select" on sops for select
	using (restaurant_id = public.current_restaurant_id());

create policy "sops_write" on sops for all
	using (restaurant_id = public.current_restaurant_id() and public.is_manager_or_above())
	with check (restaurant_id = public.current_restaurant_id() and public.is_manager_or_above());

create policy "sop_ack_select" on sop_acknowledgements for select
	using (exists (select 1 from public.sops s where s.id = sop_acknowledgements.sop_id and s.restaurant_id = public.current_restaurant_id()));

create policy "sop_ack_insert" on sop_acknowledgements for insert
	with check (profile_id = auth.uid());

-- ---------- Tasks ----------

create policy "tasks_select" on tasks for select
	using (restaurant_id = public.current_restaurant_id());

create policy "tasks_insert" on tasks for insert
	with check (restaurant_id = public.current_restaurant_id() and public.is_manager_or_above());

create policy "tasks_update" on tasks for update
	using (restaurant_id = public.current_restaurant_id() and (assigned_to = auth.uid() or public.is_manager_or_above()))
	with check (restaurant_id = public.current_restaurant_id());

create policy "tasks_delete" on tasks for delete
	using (restaurant_id = public.current_restaurant_id() and public.is_manager_or_above());

-- ---------- Food safety ----------

create policy "temperature_logs_select" on temperature_logs for select
	using (public.branch_in_current_restaurant(branch_id));

create policy "temperature_logs_insert" on temperature_logs for insert
	with check (public.branch_in_current_restaurant(branch_id));

create policy "temperature_logs_update" on temperature_logs for update
	using (public.branch_in_current_restaurant(branch_id) and public.is_supervisor_or_above());

create policy "temperature_logs_delete" on temperature_logs for delete
	using (public.branch_in_current_restaurant(branch_id) and public.is_manager_or_above());

-- ---------- Inventory & waste ----------

create policy "inventory_items_select" on inventory_items for select
	using (public.branch_in_current_restaurant(branch_id));

create policy "inventory_items_insert" on inventory_items for insert
	with check (public.branch_in_current_restaurant(branch_id) and public.is_supervisor_or_above());

create policy "inventory_items_update" on inventory_items for update
	using (public.branch_in_current_restaurant(branch_id) and public.is_supervisor_or_above());

create policy "inventory_items_delete" on inventory_items for delete
	using (public.branch_in_current_restaurant(branch_id) and public.is_manager_or_above());

create policy "inventory_transactions_select" on inventory_transactions for select
	using (exists (select 1 from public.inventory_items i where i.id = inventory_transactions.item_id and public.branch_in_current_restaurant(i.branch_id)));

create policy "inventory_transactions_insert" on inventory_transactions for insert
	with check (exists (select 1 from public.inventory_items i where i.id = inventory_transactions.item_id and public.branch_in_current_restaurant(i.branch_id)));

create policy "waste_logs_select" on waste_logs for select
	using (public.branch_in_current_restaurant(branch_id));

create policy "waste_logs_insert" on waste_logs for insert
	with check (public.branch_in_current_restaurant(branch_id));

create policy "waste_logs_delete" on waste_logs for delete
	using (public.branch_in_current_restaurant(branch_id) and public.is_manager_or_above());

-- ---------- Attendance & scheduling ----------

create policy "attendance_select" on attendance for select
	using (profile_id = auth.uid() or (public.branch_in_current_restaurant(branch_id) and public.is_supervisor_or_above()));

create policy "attendance_insert" on attendance for insert
	with check (profile_id = auth.uid() and public.branch_in_current_restaurant(branch_id));

create policy "attendance_update" on attendance for update
	using (profile_id = auth.uid() or (public.branch_in_current_restaurant(branch_id) and public.is_manager_or_above()));

create policy "shifts_select" on shifts for select
	using (public.branch_in_current_restaurant(branch_id));

create policy "shifts_write" on shifts for all
	using (public.branch_in_current_restaurant(branch_id) and public.is_manager_or_above())
	with check (public.branch_in_current_restaurant(branch_id) and public.is_manager_or_above());

create policy "leave_requests_select" on leave_requests for select
	using (
		profile_id = auth.uid()
		or exists (select 1 from public.profiles p where p.id = leave_requests.profile_id and p.restaurant_id = public.current_restaurant_id() and public.is_manager_or_above())
	);

create policy "leave_requests_insert" on leave_requests for insert
	with check (profile_id = auth.uid());

create policy "leave_requests_update" on leave_requests for update
	using (
		(profile_id = auth.uid() and status = 'pending')
		or exists (select 1 from public.profiles p where p.id = leave_requests.profile_id and p.restaurant_id = public.current_restaurant_id() and public.is_manager_or_above())
	);

-- ---------- AI summaries (writes are service-role only, from the server) ----------

create policy "ai_summaries_select" on ai_summaries for select
	using (restaurant_id = public.current_restaurant_id());
