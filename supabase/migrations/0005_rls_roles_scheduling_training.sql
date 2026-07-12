-- RLS for tables added in 0004_roles_scheduling_training.sql.
-- Reuses helper functions from 0002_rls_policies.sql: current_restaurant_id(),
-- is_manager_or_above(), branch_in_current_restaurant().

alter table job_roles enable row level security;
alter table employee_job_roles enable row level security;
alter table task_templates enable row level security;
alter table responsibilities enable row level security;
alter table job_role_responsibilities enable row level security;
alter table responsibility_checklists enable row level security;
alter table responsibility_task_templates enable row level security;
alter table courses enable row level security;
alter table course_lessons enable row level security;
alter table responsibility_courses enable row level security;
alter table course_lesson_progress enable row level security;
alter table shift_requirements enable row level security;

-- ---------- job_roles ----------

create policy "job_roles_select" on job_roles for select
	using (restaurant_id = public.current_restaurant_id());

create policy "job_roles_write" on job_roles for all
	using (restaurant_id = public.current_restaurant_id() and public.is_manager_or_above())
	with check (restaurant_id = public.current_restaurant_id() and public.is_manager_or_above());

-- ---------- employee_job_roles ----------

create policy "employee_job_roles_select" on employee_job_roles for select
	using (
		profile_id = auth.uid()
		or exists (select 1 from public.job_roles jr where jr.id = employee_job_roles.job_role_id and jr.restaurant_id = public.current_restaurant_id())
	);

create policy "employee_job_roles_write" on employee_job_roles for all
	using (
		public.is_manager_or_above()
		and exists (select 1 from public.job_roles jr where jr.id = employee_job_roles.job_role_id and jr.restaurant_id = public.current_restaurant_id())
	)
	with check (
		public.is_manager_or_above()
		and exists (select 1 from public.job_roles jr where jr.id = employee_job_roles.job_role_id and jr.restaurant_id = public.current_restaurant_id())
	);

-- ---------- task_templates ----------

create policy "task_templates_select" on task_templates for select
	using (restaurant_id = public.current_restaurant_id());

create policy "task_templates_write" on task_templates for all
	using (restaurant_id = public.current_restaurant_id() and public.is_manager_or_above())
	with check (restaurant_id = public.current_restaurant_id() and public.is_manager_or_above());

-- ---------- responsibilities ----------

create policy "responsibilities_select" on responsibilities for select
	using (restaurant_id = public.current_restaurant_id());

create policy "responsibilities_write" on responsibilities for all
	using (restaurant_id = public.current_restaurant_id() and public.is_manager_or_above())
	with check (restaurant_id = public.current_restaurant_id() and public.is_manager_or_above());

-- ---------- join tables: job_role_responsibilities / responsibility_checklists / responsibility_task_templates / responsibility_courses ----------

create policy "job_role_responsibilities_select" on job_role_responsibilities for select
	using (exists (select 1 from public.job_roles jr where jr.id = job_role_responsibilities.job_role_id and jr.restaurant_id = public.current_restaurant_id()));

create policy "job_role_responsibilities_write" on job_role_responsibilities for all
	using (public.is_manager_or_above() and exists (select 1 from public.job_roles jr where jr.id = job_role_responsibilities.job_role_id and jr.restaurant_id = public.current_restaurant_id()))
	with check (public.is_manager_or_above() and exists (select 1 from public.job_roles jr where jr.id = job_role_responsibilities.job_role_id and jr.restaurant_id = public.current_restaurant_id()));

create policy "responsibility_checklists_select" on responsibility_checklists for select
	using (exists (select 1 from public.responsibilities r where r.id = responsibility_checklists.responsibility_id and r.restaurant_id = public.current_restaurant_id()));

create policy "responsibility_checklists_write" on responsibility_checklists for all
	using (public.is_manager_or_above() and exists (select 1 from public.responsibilities r where r.id = responsibility_checklists.responsibility_id and r.restaurant_id = public.current_restaurant_id()))
	with check (public.is_manager_or_above() and exists (select 1 from public.responsibilities r where r.id = responsibility_checklists.responsibility_id and r.restaurant_id = public.current_restaurant_id()));

create policy "responsibility_task_templates_select" on responsibility_task_templates for select
	using (exists (select 1 from public.responsibilities r where r.id = responsibility_task_templates.responsibility_id and r.restaurant_id = public.current_restaurant_id()));

create policy "responsibility_task_templates_write" on responsibility_task_templates for all
	using (public.is_manager_or_above() and exists (select 1 from public.responsibilities r where r.id = responsibility_task_templates.responsibility_id and r.restaurant_id = public.current_restaurant_id()))
	with check (public.is_manager_or_above() and exists (select 1 from public.responsibilities r where r.id = responsibility_task_templates.responsibility_id and r.restaurant_id = public.current_restaurant_id()));

create policy "responsibility_courses_select" on responsibility_courses for select
	using (exists (select 1 from public.responsibilities r where r.id = responsibility_courses.responsibility_id and r.restaurant_id = public.current_restaurant_id()));

create policy "responsibility_courses_write" on responsibility_courses for all
	using (public.is_manager_or_above() and exists (select 1 from public.responsibilities r where r.id = responsibility_courses.responsibility_id and r.restaurant_id = public.current_restaurant_id()))
	with check (public.is_manager_or_above() and exists (select 1 from public.responsibilities r where r.id = responsibility_courses.responsibility_id and r.restaurant_id = public.current_restaurant_id()));

-- ---------- courses / course_lessons (visible to all restaurant members, not just managers) ----------

create policy "courses_select" on courses for select
	using (restaurant_id = public.current_restaurant_id());

create policy "courses_write" on courses for all
	using (restaurant_id = public.current_restaurant_id() and public.is_manager_or_above())
	with check (restaurant_id = public.current_restaurant_id() and public.is_manager_or_above());

create policy "course_lessons_select" on course_lessons for select
	using (exists (select 1 from public.courses c where c.id = course_lessons.course_id and c.restaurant_id = public.current_restaurant_id()));

create policy "course_lessons_write" on course_lessons for all
	using (public.is_manager_or_above() and exists (select 1 from public.courses c where c.id = course_lessons.course_id and c.restaurant_id = public.current_restaurant_id()))
	with check (public.is_manager_or_above() and exists (select 1 from public.courses c where c.id = course_lessons.course_id and c.restaurant_id = public.current_restaurant_id()));

-- ---------- course_lesson_progress ----------

create policy "course_lesson_progress_select" on course_lesson_progress for select
	using (
		profile_id = auth.uid()
		or exists (
			select 1 from public.course_lessons l
			join public.courses c on c.id = l.course_id
			where l.id = course_lesson_progress.lesson_id and c.restaurant_id = public.current_restaurant_id() and public.is_manager_or_above()
		)
	);

create policy "course_lesson_progress_insert" on course_lesson_progress for insert
	with check (
		profile_id = auth.uid()
		and exists (
			select 1 from public.course_lessons l
			join public.courses c on c.id = l.course_id
			where l.id = course_lesson_progress.lesson_id and c.restaurant_id = public.current_restaurant_id()
		)
	);

create policy "course_lesson_progress_delete" on course_lesson_progress for delete
	using (profile_id = auth.uid());

-- ---------- shift_requirements ----------

create policy "shift_requirements_select" on shift_requirements for select
	using (public.branch_in_current_restaurant(branch_id));

create policy "shift_requirements_write" on shift_requirements for all
	using (public.branch_in_current_restaurant(branch_id) and public.is_manager_or_above())
	with check (public.branch_in_current_restaurant(branch_id) and public.is_manager_or_above());
