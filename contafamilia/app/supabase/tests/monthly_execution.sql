begin;
insert into auth.users(id) values ('00000000-0000-4000-8000-000000000901'),('00000000-0000-4000-8000-000000000902');
insert into public.households(id,name) values ('10000000-0000-4000-8000-000000000901','Fixture A'),('10000000-0000-4000-8000-000000000902','Fixture B');
insert into public.household_members(household_id,user_id,role) values
('10000000-0000-4000-8000-000000000901','00000000-0000-4000-8000-000000000901','owner'),
('10000000-0000-4000-8000-000000000902','00000000-0000-4000-8000-000000000902','owner');
set local role authenticated;
select set_config('request.jwt.claim.sub','00000000-0000-4000-8000-000000000901',true);
do $$
declare
  family uuid := '10000000-0000-4000-8000-000000000901';
  first_account uuid;
  second_account uuid;
  bill uuid;
begin
  insert into public.accounts (household_id,name,kind) values (family,'Cartão A','card') returning id into first_account;
  insert into public.accounts (household_id,name,kind) values (family,'Conta B','bank') returning id into second_account;
  insert into public.statements (household_id,account_id,due_date) values (family,first_account,'2026-12-09') returning id into bill;
  update public.statements set paid=true where id=bill;
  if not (select paid from public.statements where id=bill) then raise exception 'Baixa não persistiu'; end if;
  update public.statements set paid=false where id=bill;
  if (select paid from public.statements where id=bill) then raise exception 'Estorno do status não persistiu'; end if;
  insert into public.transactions (household_id,account_id,occurred_on,kind,description,amount_cents,source_key)
  values (family,second_account,'2027-02-01','expense','Teste',100,'plano:2027-02:expense:Teste');
  begin
    insert into public.transactions (household_id,account_id,occurred_on,kind,description,amount_cents,source_key)
    values (family,first_account,'2027-02-01','expense','Teste',100,'plano:2027-02:expense:Teste');
    raise exception 'Duplicação do plano em outra conta';
  exception when unique_violation then null;
  end;
end;
$$;
select set_config('request.jwt.claim.sub','00000000-0000-4000-8000-000000000902',true);
do $$
begin
  update public.statements set paid=true where household_id='10000000-0000-4000-8000-000000000901';
  if found then raise exception 'Fatura de outra família foi alterada'; end if;
end;
$$;
rollback;
