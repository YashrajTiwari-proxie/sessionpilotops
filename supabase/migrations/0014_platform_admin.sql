-- Platform admin: a small number of accounts (set manually, not via the
-- normal per-restaurant `role` column) can read across every restaurant.
-- This is read-only oversight - it does not grant write/delete access to
-- other tenants' data, and does not touch storage.objects (file access).

alter table profiles add column is_platform_admin boolean not null default false;

create or replace function public.is_platform_admin()
returns boolean
language sql
security definer
stable
set search_path = public
as $$
	select coalesce((select is_platform_admin from public.profiles where id = auth.uid()), false);
$$;

create policy "ai_summaries_platform_admin_select" on ai_summaries for select using (public.is_platform_admin());
create policy "announcement_comments_platform_admin_select" on announcement_comments for select using (public.is_platform_admin());
create policy "announcement_reactions_platform_admin_select" on announcement_reactions for select using (public.is_platform_admin());
create policy "announcements_platform_admin_select" on announcements for select using (public.is_platform_admin());
create policy "attendance_platform_admin_select" on attendance for select using (public.is_platform_admin());
create policy "branch_areas_platform_admin_select" on branch_areas for select using (public.is_platform_admin());
create policy "branches_platform_admin_select" on branches for select using (public.is_platform_admin());
create policy "chat_conversation_members_platform_admin_select" on chat_conversation_members for select using (public.is_platform_admin());
create policy "chat_conversations_platform_admin_select" on chat_conversations for select using (public.is_platform_admin());
create policy "chat_messages_platform_admin_select" on chat_messages for select using (public.is_platform_admin());
create policy "checklist_items_platform_admin_select" on checklist_items for select using (public.is_platform_admin());
create policy "checklist_responses_platform_admin_select" on checklist_responses for select using (public.is_platform_admin());
create policy "checklist_runs_platform_admin_select" on checklist_runs for select using (public.is_platform_admin());
create policy "checklists_platform_admin_select" on checklists for select using (public.is_platform_admin());
create policy "course_lesson_progress_platform_admin_select" on course_lesson_progress for select using (public.is_platform_admin());
create policy "course_lessons_platform_admin_select" on course_lessons for select using (public.is_platform_admin());
create policy "courses_platform_admin_select" on courses for select using (public.is_platform_admin());
create policy "employee_documents_platform_admin_select" on employee_documents for select using (public.is_platform_admin());
create policy "employee_job_roles_platform_admin_select" on employee_job_roles for select using (public.is_platform_admin());
create policy "incidents_platform_admin_select" on incidents for select using (public.is_platform_admin());
create policy "inventory_items_platform_admin_select" on inventory_items for select using (public.is_platform_admin());
create policy "inventory_transactions_platform_admin_select" on inventory_transactions for select using (public.is_platform_admin());
create policy "job_role_responsibilities_platform_admin_select" on job_role_responsibilities for select using (public.is_platform_admin());
create policy "job_roles_platform_admin_select" on job_roles for select using (public.is_platform_admin());
create policy "leave_requests_platform_admin_select" on leave_requests for select using (public.is_platform_admin());
create policy "profiles_platform_admin_select" on profiles for select using (public.is_platform_admin());
create policy "responsibilities_platform_admin_select" on responsibilities for select using (public.is_platform_admin());
create policy "responsibility_checklists_platform_admin_select" on responsibility_checklists for select using (public.is_platform_admin());
create policy "responsibility_courses_platform_admin_select" on responsibility_courses for select using (public.is_platform_admin());
create policy "responsibility_task_templates_platform_admin_select" on responsibility_task_templates for select using (public.is_platform_admin());
create policy "restaurants_platform_admin_select" on restaurants for select using (public.is_platform_admin());
create policy "shift_requirements_platform_admin_select" on shift_requirements for select using (public.is_platform_admin());
create policy "shifts_platform_admin_select" on shifts for select using (public.is_platform_admin());
create policy "sop_acknowledgements_platform_admin_select" on sop_acknowledgements for select using (public.is_platform_admin());
create policy "sops_platform_admin_select" on sops for select using (public.is_platform_admin());
create policy "task_templates_platform_admin_select" on task_templates for select using (public.is_platform_admin());
create policy "tasks_platform_admin_select" on tasks for select using (public.is_platform_admin());
create policy "temperature_logs_platform_admin_select" on temperature_logs for select using (public.is_platform_admin());
create policy "waste_logs_platform_admin_select" on waste_logs for select using (public.is_platform_admin());
