-- Invoices, issued by SessionPilot to each restaurant. Numbered from one
-- global internal counter (invoice_number_seq) - never re-used, never reset.

create sequence invoice_number_seq start 1;

create table invoices (
	id uuid primary key default gen_random_uuid(),
	invoice_number text not null unique,
	restaurant_id uuid not null references restaurants (id) on delete cascade,
	period_start date not null,
	period_end date not null,
	issue_date date not null default current_date,
	due_date date,
	currency text not null,
	amount numeric(10, 2) not null,
	status text not null default 'unpaid' check (status in ('unpaid', 'paid', 'void')),
	paid_at timestamptz,
	paid_by uuid references profiles (id),
	-- Snapshots of the customer's and SessionPilot's own details at issue time,
	-- so later edits to legal/bank info never rewrite a historical invoice.
	customer_snapshot jsonb not null default '{}'::jsonb,
	company_snapshot jsonb not null default '{}'::jsonb,
	notes text,
	created_by uuid references profiles (id),
	created_at timestamptz not null default now(),
	unique (restaurant_id, period_start)
);

create index invoices_restaurant_idx on invoices (restaurant_id, period_start desc);

alter table invoices enable row level security;

create policy "invoices_select_own_restaurant" on invoices for select
	using (restaurant_id = public.current_restaurant_id());

create policy "invoices_super_admin_all" on invoices for all
	using (public.is_super_admin())
	with check (public.is_super_admin());

-- Generates (and returns the id of) the invoice for a restaurant's billing
-- period. Blocks periods that haven't started yet - a restaurant's December
-- period can't be issued in November, only from December 1st onward. Late
-- generation (catching up a missed month) is still allowed on purpose.
create or replace function public.generate_invoice_for_period(
	p_restaurant_id uuid,
	p_period_start date,
	p_created_by uuid
)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
	r restaurants;
	c company_settings;
	v_period_end date;
	v_amount numeric(10, 2);
	v_due_date date;
	v_number text;
	v_id uuid;
begin
	if not public.is_super_admin() then
		raise exception 'Only a super admin can generate invoices.';
	end if;

	if p_period_start <> date_trunc('month', p_period_start)::date then
		raise exception 'period_start must be the first day of a month.';
	end if;

	if p_period_start > current_date then
		raise exception 'Cannot generate an invoice for a period that has not started yet.';
	end if;

	select * into r from restaurants where id = p_restaurant_id;
	if r.id is null then
		raise exception 'Restaurant not found.';
	end if;
	if r.plan_price_amount is null or r.plan_price_period is null or r.billing_frequency is null then
		raise exception 'This restaurant has no billing plan set up yet.';
	end if;

	select * into c from company_settings limit 1;

	if r.billing_frequency = 'monthly' then
		v_period_end := (p_period_start + interval '1 month' - interval '1 day')::date;
		v_amount := case when r.plan_price_period = 'annual' then round(r.plan_price_amount / 12, 2) else r.plan_price_amount end;
	else
		v_period_end := (p_period_start + interval '1 year' - interval '1 day')::date;
		v_amount := case when r.plan_price_period = 'annual' then r.plan_price_amount else round(r.plan_price_amount * 12, 2) end;
	end if;

	v_due_date := (p_period_start + interval '14 days')::date;
	v_number := 'SP-' || lpad(nextval('invoice_number_seq')::text, 6, '0');

	insert into invoices (
		invoice_number, restaurant_id, period_start, period_end, issue_date, due_date,
		currency, amount, customer_snapshot, company_snapshot, created_by
	) values (
		v_number, r.id, p_period_start, v_period_end, current_date, v_due_date,
		r.currency, v_amount,
		jsonb_build_object(
			'legal_name', r.legal_name, 'display_name', r.name, 'country', r.country,
			'org_number', r.org_number, 'kvk_number', r.kvk_number
		),
		to_jsonb(c),
		p_created_by
	)
	returning id into v_id;

	return v_id;
end;
$$;

revoke all on function public.generate_invoice_for_period(uuid, date, uuid) from public;
grant execute on function public.generate_invoice_for_period(uuid, date, uuid) to authenticated;

-- Updates a restaurant's current billing plan and records the change, so
-- "what did they pay before, and when did it change" is always answerable.
create or replace function public.update_restaurant_plan(
	p_restaurant_id uuid,
	p_price_amount numeric,
	p_price_period text,
	p_billing_frequency text,
	p_commitment_months int,
	p_commitment_start date,
	p_changed_by uuid,
	p_note text
)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
	if not public.is_super_admin() then
		raise exception 'Only a super admin can change a billing plan.';
	end if;

	update restaurants set
		plan_price_amount = p_price_amount,
		plan_price_period = p_price_period,
		billing_frequency = p_billing_frequency,
		commitment_months = p_commitment_months,
		commitment_start_date = p_commitment_start
	where id = p_restaurant_id;

	insert into restaurant_plan_history (
		restaurant_id, plan_price_amount, plan_price_period, billing_frequency,
		commitment_months, commitment_start_date, currency, changed_by, note
	)
	select id, plan_price_amount, plan_price_period, billing_frequency,
		commitment_months, commitment_start_date, currency, p_changed_by, p_note
	from restaurants where id = p_restaurant_id;
end;
$$;

revoke all on function public.update_restaurant_plan(uuid, numeric, text, text, int, date, uuid, text) from public;
grant execute on function public.update_restaurant_plan(uuid, numeric, text, text, int, date, uuid, text) to authenticated;
