-- Teste do fluxo de homologação. Os dados são revertidos ao final.
begin;
insert into auth.users(id) values
  ('00000000-0000-4000-8000-000000000101'),
  ('00000000-0000-4000-8000-000000000102');
insert into public.households(id,name) values
  ('10000000-0000-4000-8000-000000000101','Piloto fictício A'),
  ('10000000-0000-4000-8000-000000000102','Piloto fictício B');
insert into public.household_members values
  ('10000000-0000-4000-8000-000000000101','00000000-0000-4000-8000-000000000101','owner',now()),
  ('10000000-0000-4000-8000-000000000102','00000000-0000-4000-8000-000000000102','owner',now());
set local role authenticated;
select set_config('request.jwt.claim.sub','00000000-0000-4000-8000-000000000101',true);
do $$
declare
  family uuid := '10000000-0000-4000-8000-000000000101';
  other_family uuid := '10000000-0000-4000-8000-000000000102';
  account uuid;
  statement uuid;
  goal uuid;
  plan jsonb := '[{"month":"2027-01-01","kind":"expense","label":"Nubank","amount_cents":10000,"category":"Cartões"}]';
begin
  insert into public.accounts(household_id,name,kind)
  values (family,'Nubank','card') returning id into account;
  insert into public.statements(household_id,account_id,due_date)
  values (family,account,'2027-01-09') returning id into statement;

  insert into public.transactions(household_id,account_id,statement_id,occurred_on,kind,description,amount_cents,source_key,paid)
  values (family,account,statement,'2026-12-20','expense','Compra fictícia',10000,'fatura:compra',false),
         (family,account,statement,'2026-12-21','refund','Crédito fictício',500,'fatura:credito',false),
         (family,account,statement,'2026-12-22','statement_payment','Pagamento recebido',20000,'fatura:pagamento',false);
  insert into public.transactions(household_id,account_id,statement_id,occurred_on,kind,description,amount_cents,source_key)
  values (family,account,statement,'2026-12-20','expense','Compra fictícia',10000,'fatura:compra')
  on conflict (household_id,account_id,source_key) do nothing;
  if (select count(*) from public.transactions where household_id = family) <> 3 then
    raise exception 'Reimportação duplicou os movimentos.';
  end if;
  update public.transactions set paid = true where source_key = 'fatura:compra';
  if not (select paid from public.transactions where source_key = 'fatura:compra') then
    raise exception 'Status de pagamento não foi salvo.';
  end if;

  insert into public.savings_goals(household_id,account_id,name,target_cents,current_cents)
  values (family,account,'Teste',10000,100) returning id into goal;
  update public.savings_goals set current_cents = 200 where id = goal;
  if (select current_cents from public.savings_goals where id = goal) <> 200 then
    raise exception 'Saldo da meta não foi atualizado.';
  end if;

  perform public.replace_family_plan(family,plan);
  perform public.replace_family_plan(family,plan);
  if (select count(*) from public.budget_entries where household_id = family) <> 1 then
    raise exception 'O plano não foi substituído.';
  end if;
  begin
    perform public.replace_family_plan(family,plan || plan);
    raise exception 'O plano inválido foi aceito.';
  exception when unique_violation then null;
  end;
  if (select count(*) from public.budget_entries where household_id = family) <> 1 then
    raise exception 'O plano anterior foi perdido.';
  end if;
  begin
    perform public.replace_family_plan(other_family,plan);
    raise exception 'O usuário conseguiu alterar o orçamento de outra família.';
  exception when insufficient_privilege then null;
  end;
end;
$$;
rollback;
