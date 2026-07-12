-- Job roles, responsibilities, task templates, training/LMS, and shift planning.
-- Run after 0001-0003. Run 0005_rls_roles_scheduling_training.sql immediately after this.

-- ---------- Job roles (distinct from the permission `role` enum) ----------

create table job_roles (
	id uuid primary key default gen_random_uuid(),
	restaurant_id uuid not null references restaurants (id) on delete cascade,
	name text not null,
	created_at timestamptz not null default now()
);

create table employee_job_roles (
	profile_id uuid not null references profiles (id) on delete cascade,
	job_role_id uuid not null references job_roles (id) on delete cascade,
	assigned_at timestamptz not null default now(),
	primary key (profile_id, job_role_id)
);

-- ---------- Task templates (reusable task definitions; back checklist items) ----------

create table task_templates (
	id uuid primary key default gen_random_uuid(),
	restaurant_id uuid not null references restaurants (id) on delete cascade,
	title text not null,
	description text,
	category text,
	default_priority task_priority not null default 'medium',
	created_by uuid not null references profiles (id),
	created_at timestamptz not null default now()
);

alter table checklist_items add column task_template_id uuid references task_templates (id) on delete set null;

-- ---------- Checklists: routines (recurring) vs one-time ----------

alter table checklists add column is_recurring boolean not null default true;
alter table checklists add column recurrence_days smallint[]; -- null/empty = every day, else 0=Sun..6=Sat
alter table checklists add column default_due_time time;

alter table checklist_runs add column run_date date;
create unique index checklist_runs_unique_recurring on checklist_runs (checklist_id, run_date) where run_date is not null;

-- ---------- Responsibilities (bundle checklists + task templates + courses) ----------

create table responsibilities (
	id uuid primary key default gen_random_uuid(),
	restaurant_id uuid not null references restaurants (id) on delete cascade,
	name text not null,
	description text,
	created_by uuid not null references profiles (id),
	created_at timestamptz not null default now()
);

create table job_role_responsibilities (
	job_role_id uuid not null references job_roles (id) on delete cascade,
	responsibility_id uuid not null references responsibilities (id) on delete cascade,
	primary key (job_role_id, responsibility_id)
);

create table responsibility_checklists (
	responsibility_id uuid not null references responsibilities (id) on delete cascade,
	checklist_id uuid not null references checklists (id) on delete cascade,
	primary key (responsibility_id, checklist_id)
);

create table responsibility_task_templates (
	responsibility_id uuid not null references responsibilities (id) on delete cascade,
	task_template_id uuid not null references task_templates (id) on delete cascade,
	primary key (responsibility_id, task_template_id)
);

-- ---------- Training (LMS) ----------

create table courses (
	id uuid primary key default gen_random_uuid(),
	restaurant_id uuid not null references restaurants (id) on delete cascade,
	title text not null,
	description text,
	created_by uuid not null references profiles (id),
	created_at timestamptz not null default now()
);

create table course_lessons (
	id uuid primary key default gen_random_uuid(),
	course_id uuid not null references courses (id) on delete cascade,
	title text not null,
	video_url text not null,
	sort_order int not null default 0
);

create table responsibility_courses (
	responsibility_id uuid not null references responsibilities (id) on delete cascade,
	course_id uuid not null references courses (id) on delete cascade,
	primary key (responsibility_id, course_id)
);

create table course_lesson_progress (
	id uuid primary key default gen_random_uuid(),
	lesson_id uuid not null references course_lessons (id) on delete cascade,
	profile_id uuid not null references profiles (id) on delete cascade,
	completed_at timestamptz not null default now(),
	unique (lesson_id, profile_id)
);

-- ---------- Shift planning ----------

create table shift_requirements (
	id uuid primary key default gen_random_uuid(),
	branch_id uuid not null references branches (id) on delete cascade,
	requirement_date date not null,
	job_role_id uuid not null references job_roles (id) on delete cascade,
	count_needed int not null default 1,
	start_time time not null,
	end_time time not null,
	station text,
	created_at timestamptz not null default now()
);

alter table shifts add column job_role_id uuid references job_roles (id) on delete set null;
alter table shifts add column requirement_id uuid references shift_requirements (id) on delete set null;
