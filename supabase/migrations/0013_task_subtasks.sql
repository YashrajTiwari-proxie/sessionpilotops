-- Subtasks: a task can belong to a parent task. RLS is already scoped by
-- restaurant_id/branch_id on the tasks table itself, so no new policies needed.

alter table tasks add column parent_task_id uuid references tasks (id) on delete cascade;
create index tasks_parent_task_id_idx on tasks (parent_task_id);
