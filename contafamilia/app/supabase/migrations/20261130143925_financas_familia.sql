begin;

create schema if not exists app_private;
revoke all on schema app_private from public, anon, authenticated;
grant usage on schema app_private to authenticated;

create table public.households (
  id uuid primary key default gen_random_uuid(),
  name text not null check (length(trim(name)) between 1 and 120),
  created_at timestamptz not null default now()
);

create table public.household_members (
  household_id uuid not null references public.households(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  role text not null check (role in ('owner', 'member')),
  created_at timestamptz not null default now(),
  primary key (household_id, user_id)
);
create index household_members_by_user on public.household_members(user_id, household_id);

create function app_private.member_households() returns setof uuid
language sql stable security definer set search_path = ''
as $$
  select household_id
  from public.household_members
  where user_id = (select auth.uid());
$$;
revoke all on function app_private.member_households() from public, anon, authenticated;
grant execute on function app_private.member_households() to authenticated;

create table public.accounts (
  id uuid primary key default gen_random_uuid(),
  household_id uuid not null references public.households(id) on delete cascade,
  name text not null check (length(trim(name)) between 1 and 120),
  kind text not null check (kind in ('cash','bank','card','reserve')),
  currency text not null default 'BRL' check (currency = 'BRL'),
  created_at timestamptz not null default now(),
  unique (household_id, id)
);

create table public.statements (
  id uuid primary key default gen_random_uuid(),
  household_id uuid not null,
  account_id uuid not null,
  due_date date not null,
  created_at timestamptz not null default now(),
  foreign key (household_id, account_id) references public.accounts(household_id, id),
  unique (household_id, account_id, due_date),
  unique (household_id, account_id, id)
);

create table public.transactions (
  id uuid primary key default gen_random_uuid(),
  household_id uuid not null,
  account_id uuid not null,
  statement_id uuid,
  transfer_to_account_id uuid,
  occurred_on date not null,
  kind text not null check (kind in ('income','expense','transfer','refund','statement_payment')),
  description text not null check (length(trim(description)) between 1 and 500),
  amount_cents bigint not null check (amount_cents between 1 and 9007199254740991),
  category text check (length(category) <= 120),
  source_key text check (length(trim(source_key)) between 1 and 200),
  created_by uuid default auth.uid() references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  foreign key (household_id, account_id) references public.accounts(household_id, id),
  foreign key (household_id, transfer_to_account_id) references public.accounts(household_id, id),
  foreign key (household_id, account_id, statement_id) references public.statements(household_id, account_id, id),
  check ((kind = 'transfer') = (transfer_to_account_id is not null)),
  check (transfer_to_account_id is distinct from account_id),
  check (kind <> 'statement_payment' or statement_id is not null),
  check (statement_id is null or kind in ('expense','refund','statement_payment')),
  unique (household_id, account_id, source_key)
);
create index transactions_by_month on public.transactions(household_id, occurred_on);
create index transactions_by_statement on public.transactions(household_id, account_id, statement_id)
  where statement_id is not null;

create table public.budget_entries (
  id uuid primary key default gen_random_uuid(),
  household_id uuid not null references public.households(id) on delete cascade,
  month date not null check (extract(day from month) = 1),
  kind text not null check (kind in ('income','expense')),
  label text not null check (length(trim(label)) between 1 and 120),
  amount_cents bigint not null check (amount_cents between 0 and 9007199254740991),
  unique (household_id, month, kind, label)
);

create table public.savings_goals (
  id uuid primary key default gen_random_uuid(),
  household_id uuid not null,
  account_id uuid not null,
  name text not null check (length(trim(name)) between 1 and 120),
  target_cents bigint not null check (target_cents between 1 and 9007199254740991),
  target_date date,
  foreign key (household_id, account_id) references public.accounts(household_id, id)
);
create index savings_goals_by_account on public.savings_goals(household_id, account_id);

alter table public.households enable row level security;
alter table public.household_members enable row level security;
create policy read_household on public.households for select to authenticated
  using (id in (select app_private.member_households()));
create policy read_own_membership on public.household_members for select to authenticated
  using (user_id = (select auth.uid()));

revoke all on public.households, public.household_members from public, anon, authenticated;
grant select on public.households, public.household_members to authenticated;

do $$
declare
  table_name text;
begin
  foreach table_name in array array['accounts','statements','transactions','budget_entries','savings_goals']
  loop
    execute format('alter table public.%I enable row level security', table_name);
    execute format('revoke all on public.%I from public, anon, authenticated', table_name);
    execute format('grant select, delete on public.%I to authenticated', table_name);
    execute format(
      'create policy household_scope on public.%I for all to authenticated
         using (household_id in (select app_private.member_households()))
         with check (household_id in (select app_private.member_households()))',
      table_name
    );
  end loop;
end;
$$;

grant insert (id, household_id, name, kind) on public.accounts to authenticated;
grant update (name) on public.accounts to authenticated;
grant insert (id, household_id, account_id, due_date) on public.statements to authenticated;
grant update (due_date) on public.statements to authenticated;
grant insert (id, household_id, account_id, statement_id, transfer_to_account_id, occurred_on,
  kind, description, amount_cents, category, source_key) on public.transactions to authenticated;
grant update (statement_id, transfer_to_account_id, occurred_on, kind, description,
  amount_cents, category) on public.transactions to authenticated;
grant insert (id, household_id, month, kind, label, amount_cents) on public.budget_entries to authenticated;
grant update (month, kind, label, amount_cents) on public.budget_entries to authenticated;
grant insert (id, household_id, account_id, name, target_cents, target_date) on public.savings_goals to authenticated;
grant update (name, target_cents, target_date) on public.savings_goals to authenticated;

commit;
