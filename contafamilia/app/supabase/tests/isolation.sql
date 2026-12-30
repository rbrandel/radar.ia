-- Execute as migration administrator in a test database. The fixture is rolled back.
begin;

insert into auth.users(id) values
  ('00000000-0000-4000-8000-000000000001'),
  ('00000000-0000-4000-8000-000000000002'),
  ('00000000-0000-4000-8000-000000000003');

insert into public.households(id, name) values
  ('10000000-0000-4000-8000-000000000001', 'Família A'),
  ('10000000-0000-4000-8000-000000000002', 'Família B');

insert into public.household_members(household_id, user_id, role) values
  ('10000000-0000-4000-8000-000000000001','00000000-0000-4000-8000-000000000001','owner'),
  ('10000000-0000-4000-8000-000000000001','00000000-0000-4000-8000-000000000002','member'),
  ('10000000-0000-4000-8000-000000000002','00000000-0000-4000-8000-000000000003','owner');

insert into public.accounts(id, household_id, name, kind) values
  ('20000000-0000-4000-8000-000000000001','10000000-0000-4000-8000-000000000001','Conta A','bank'),
  ('20000000-0000-4000-8000-000000000002','10000000-0000-4000-8000-000000000002','Conta B','bank');

set local role authenticated;
select set_config('request.jwt.claim.sub','00000000-0000-4000-8000-000000000001',true);

do $$
begin
  if (select count(*) from public.households) <> 1
      or (select count(*) from public.accounts) <> 1 then
    raise exception 'A conta A deve enxergar somente a própria família';
  end if;

  insert into public.transactions(household_id, account_id, occurred_on, kind, description, amount_cents, source_key)
  values ('10000000-0000-4000-8000-000000000001','20000000-0000-4000-8000-000000000001',
    '2027-01-01','expense','Compra fictícia',100,'arquivo:linha1');

  begin
    insert into public.transactions(household_id, account_id, occurred_on, kind, description, amount_cents, source_key)
    values ('10000000-0000-4000-8000-000000000001','20000000-0000-4000-8000-000000000001',
      '2027-01-01','expense','Compra repetida',100,'arquivo:linha1');
    raise exception 'O banco aceitou uma chave de origem repetida';
  exception when unique_violation then null;
  end;

  begin
    insert into public.transactions(household_id, account_id, occurred_on, kind, description, amount_cents)
    values ('10000000-0000-4000-8000-000000000001','20000000-0000-4000-8000-000000000002',
      '2027-01-01','expense','Conta alheia',100);
    raise exception 'O banco aceitou vínculo com conta de outra família';
  exception when foreign_key_violation then null;
  end;

  begin
    insert into public.household_members values
      ('10000000-0000-4000-8000-000000000002','00000000-0000-4000-8000-000000000001','owner');
    raise exception 'O usuário conseguiu se incluir em outra família';
  exception when insufficient_privilege then null;
  end;

  begin
    insert into public.accounts(household_id, name, kind)
    values ('10000000-0000-4000-8000-000000000002','Conta indevida','bank');
    raise exception 'O usuário conseguiu criar conta em outra família';
  exception when insufficient_privilege then null;
  end;
end;
$$;

select set_config('request.jwt.claim.sub','00000000-0000-4000-8000-000000000002',true);
do $$
begin
  if (select count(*) from public.transactions) <> 1 then
    raise exception 'Um segundo membro da mesma família deve ver a compra';
  end if;
end;
$$;

select set_config('request.jwt.claim.sub','00000000-0000-4000-8000-000000000003',true);
do $$
begin
  if exists(select 1 from public.transactions) then
    raise exception 'A família B conseguiu ler uma despesa da família A';
  end if;
  update public.transactions set description = 'Alteração indevida';
  if found then
    raise exception 'A família B conseguiu editar uma despesa da família A';
  end if;
  delete from public.transactions;
  if found then
    raise exception 'A família B conseguiu apagar uma despesa da família A';
  end if;
end;
$$;

set local role anon;
do $$
begin
  begin
    perform id from public.households;
    raise exception 'Uma sessão anônima conseguiu consultar famílias';
  exception when insufficient_privilege then null;
  end;
end;
$$;

rollback;
