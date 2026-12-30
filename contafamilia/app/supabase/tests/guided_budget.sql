-- Teste de revisão do plano. Os dados são revertidos ao final.
begin;
insert into auth.users(id) values ('00000000-0000-4000-8000-000000000801');
insert into public.households(id,name) values
  ('10000000-0000-4000-8000-000000000801','Fixture A'),
  ('10000000-0000-4000-8000-000000000802','Fixture B');
insert into public.household_members(household_id,user_id,role) values
  ('10000000-0000-4000-8000-000000000801','00000000-0000-4000-8000-000000000801','owner');

set local role authenticated;
select set_config('request.jwt.claim.sub','00000000-0000-4000-8000-000000000801',true);
do $$
declare
  family uuid := '10000000-0000-4000-8000-000000000801';
  other_family uuid := '10000000-0000-4000-8000-000000000802';
  row_jan jsonb := '[{"month":"2028-01-01","kind":"expense","label":"Mercado","amount_cents":12000,"category":"Alimentação"}]';
  update_jan jsonb := '[{"month":"2028-01-01","kind":"expense","label":"Mercado","amount_cents":0,"category":"Alimentação"}]';
  row_feb jsonb := '[{"month":"2028-02-01","kind":"expense","label":"Mercado","amount_cents":12000,"category":"Alimentação"}]';
begin
  if public.save_budget_draft(family,row_jan,false) <> 1 then raise exception 'O novo valor não foi salvo'; end if;
  if public.save_budget_draft(family,update_jan || row_feb,false) <> 1 then raise exception 'O padrão deve manter janeiro e incluir fevereiro'; end if;
  if (select amount_cents from public.budget_entries where household_id=family and month='2028-01-01') <> 12000 then
    raise exception 'Janeiro já preenchido foi alterado sem confirmação';
  end if;
  if public.save_budget_draft(family,update_jan,true) <> 1 then raise exception 'O ajuste a zero não foi salvo'; end if;
  if (select amount_cents from public.budget_entries where household_id=family and month='2028-02-01') <> 12000 then
    raise exception 'Fevereiro foi alterado junto de janeiro';
  end if;
  begin
    perform public.save_budget_draft(other_family,row_jan,true);
    raise exception 'Uma família conseguiu alterar o plano de outra';
  exception when insufficient_privilege then null;
  end;
end;
$$;
rollback;
