alter table public.transactions add column paid boolean not null default false;
alter table public.savings_goals add column current_cents bigint not null default 0
  check (current_cents between 0 and 9007199254740991);
alter table public.budget_entries add column category text check (length(category) <= 120);

grant insert (paid), update (paid, account_id) on public.transactions to authenticated;
grant insert (current_cents), update (current_cents) on public.savings_goals to authenticated;
grant insert (category), update (category) on public.budget_entries to authenticated;

create function public.replace_family_plan(target_household uuid, entries jsonb)
returns void language plpgsql security invoker set search_path = ''
as $$
begin
  if not exists (select 1 from public.households h where h.id = target_household) then
    raise exception 'Família indisponível.' using errcode = '42501';
  end if;
  if entries is null or jsonb_typeof(entries) <> 'array' then
    raise exception 'Plano inválido.' using errcode = '22023';
  end if;
  if jsonb_array_length(entries) not between 1 and 3000
     or exists (
       select 1 from jsonb_to_recordset(entries) as r(month date)
       where r.month is null or r.month < date '2026-12-01' or r.month >= date '2028-01-01'
     ) then
    raise exception 'O plano deve conter competências de dezembro de 2026 a dezembro de 2027.'
      using errcode = '22023';
  end if;
  perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(target_household::text, 884157));
  delete from public.budget_entries
    where household_id = target_household and month >= date '2026-12-01' and month < date '2028-01-01';
  insert into public.budget_entries (household_id, month, kind, label, amount_cents, category)
  select target_household, r.month, r.kind, r.label, r.amount_cents, r.category
  from jsonb_to_recordset(entries) as r(month date, kind text, label text, amount_cents bigint, category text);
end;
$$;

revoke all on function public.replace_family_plan(uuid, jsonb) from public, anon, authenticated;
grant execute on function public.replace_family_plan(uuid, jsonb) to authenticated;
