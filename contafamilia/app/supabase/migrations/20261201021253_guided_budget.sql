create function public.save_budget_draft(target_household uuid, entries jsonb, overwrite boolean default false)
returns integer
language plpgsql
security invoker
set search_path = ''
as $$
declare
  saved integer;
begin
  if not exists (select 1 from public.households where id = target_household) then
    raise exception 'Família indisponível.' using errcode = '42501';
  end if;
  if entries is null or jsonb_typeof(entries) <> 'array' then
    raise exception 'Plano inválido.' using errcode = '22023';
  end if;
  if jsonb_array_length(entries) not between 1 and 3000 then
    raise exception 'Envie entre 1 e 3.000 valores previstos.' using errcode = '22023';
  end if;

  perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(target_household::text, 884157));
  insert into public.budget_entries (household_id, month, kind, label, amount_cents, category)
  select target_household, r.month, r.kind, r.label, r.amount_cents, r.category
  from jsonb_to_recordset(entries) as r(month date, kind text, label text, amount_cents bigint, category text)
  on conflict (household_id, month, kind, label) do update
    set amount_cents = excluded.amount_cents, category = excluded.category
    where overwrite
      and (budget_entries.amount_cents, budget_entries.category)
        is distinct from (excluded.amount_cents, excluded.category);
  get diagnostics saved = row_count;
  return saved;
end;
$$;

revoke all on function public.save_budget_draft(uuid,jsonb,boolean) from public, anon, authenticated;
grant execute on function public.save_budget_draft(uuid,jsonb,boolean) to authenticated;
