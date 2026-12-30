alter table public.statements add column paid boolean not null default false;
grant update (paid) on public.statements to authenticated;

create unique index transactions_one_execution_per_budget_item
  on public.transactions (household_id, source_key)
  where source_key like 'plano:%';
