create table public.family_tasks (
  id uuid primary key default gen_random_uuid(),
  household_id uuid not null references public.households(id) on delete cascade,
  assignee text not null check (length(trim(assignee)) between 1 and 80),
  title text not null check (length(trim(title)) between 1 and 160),
  due_date date not null,
  done boolean not null default false,
  created_at timestamptz not null default now()
);
create index family_tasks_household_due on public.family_tasks(household_id,due_date);
alter table public.family_tasks enable row level security;
revoke all on public.family_tasks from public, anon, authenticated;
grant select, delete, insert (household_id,assignee,title,due_date), update (assignee,title,due_date,done)
  on public.family_tasks to authenticated;
create policy family_tasks_members on public.family_tasks for all to authenticated
  using (household_id in (select app_private.member_households()))
  with check (household_id in (select app_private.member_households()));
