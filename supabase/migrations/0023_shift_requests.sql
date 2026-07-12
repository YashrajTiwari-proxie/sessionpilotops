-- Employees can ask to be scheduled into an open (not-yet-filled) shift
-- requirement slot; a manager approves (creating the actual shift row) or
-- rejects. Mirrors the existing leave_requests RLS pattern.

create type shift_request_status as enum ('pending', 'approved', 'rejected');

create table shift_requests (
	id uuid primary key default gen_random_uuid(),
	requirement_id uuid not null references shift_requirements (id) on delete cascade,
	profile_id uuid not null references profiles (id) on delete cascade,
	status shift_request_status not null default 'pending',
	responded_by uuid references profiles (id),
	responded_at timestamptz,
	created_at timestamptz not null default now(),
	unique (requirement_id, profile_id)
);

create index shift_requests_requirement_idx on shift_requests (requirement_id);

alter table shift_requests enable row level security;

create policy "shift_requests_select" on shift_requests for select
	using (
		profile_id = auth.uid()
		or exists (
			select 1 from shift_requirements r
			where r.id = shift_requests.requirement_id
			and public.branch_in_current_restaurant(r.branch_id)
			and public.is_manager_or_above()
		)
	);

create policy "shift_requests_insert" on shift_requests for insert
	with check (profile_id = auth.uid());

create policy "shift_requests_update" on shift_requests for update
	using (
		exists (
			select 1 from shift_requirements r
			where r.id = shift_requests.requirement_id
			and public.branch_in_current_restaurant(r.branch_id)
			and public.is_manager_or_above()
		)
	);

create policy "shift_requests_delete" on shift_requests for delete
	using (profile_id = auth.uid() and status = 'pending');
