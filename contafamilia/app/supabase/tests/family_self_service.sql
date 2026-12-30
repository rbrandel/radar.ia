-- Convites, preferências e solicitações são testados sem persistir os dados.
begin;
insert into auth.users(id,email,email_confirmed_at) values
 ('00000000-0000-4000-8000-000000000601','owner@example.test',now()),
 ('00000000-0000-4000-8000-000000000602','member@example.test',now()),
 ('00000000-0000-4000-8000-000000000603','other@example.test',now());
insert into public.households(id,name) values
 ('10000000-0000-4000-8000-000000000601','Fixture A'),
 ('10000000-0000-4000-8000-000000000603','Fixture B');
insert into public.household_members(household_id,user_id,role) values
 ('10000000-0000-4000-8000-000000000601','00000000-0000-4000-8000-000000000601','owner'),
 ('10000000-0000-4000-8000-000000000603','00000000-0000-4000-8000-000000000603','owner');

set local role authenticated;
select set_config('request.jwt.claim.sub','00000000-0000-4000-8000-000000000601',true);
do $$
declare
  family uuid := '10000000-0000-4000-8000-000000000601';
  owner_id uuid := '00000000-0000-4000-8000-000000000601';
  member_id uuid := '00000000-0000-4000-8000-000000000602';
  outside_id uuid := '00000000-0000-4000-8000-000000000603';
  token uuid;
begin
  token := public.create_household_invite(family,'MEMBER@example.test');
  insert into public.financial_preferences(household_id,income,reserve,priority)
    values(family,'fixa','sim','cartao');
  perform set_config('request.jwt.claim.sub',outside_id::text,true);
  begin
    perform public.accept_household_invite(token);
    raise exception 'O convite foi aceito por um e-mail diferente.';
  exception when insufficient_privilege then null;
  end;
  if exists(select 1 from public.financial_preferences where household_id=family) then
    raise exception 'As preferências ficaram visíveis para outra família.';
  end if;
  perform set_config('request.jwt.claim.sub',member_id::text,true);
  if public.accept_household_invite(token) <> family then
    raise exception 'O membro confirmado não foi vinculado.';
  end if;
  begin
    perform public.accept_household_invite(token);
    raise exception 'O mesmo convite pode ser aceito duas vezes.';
  exception when insufficient_privilege then null;
  end;
  begin
    perform public.create_household_invite(family,'another@example.test');
    raise exception 'Um membro comum conseguiu criar um convite.';
  exception when insufficient_privilege then null;
  end;
  if exists(select 1 from public.financial_preferences where household_id=family) then
    raise exception 'As preferências ficaram visíveis para outro membro.';
  end if;
  insert into public.account_removal_requests (user_id) values(member_id);
  perform set_config('request.jwt.claim.sub',owner_id::text,true);
  if exists(select 1 from public.account_removal_requests) then
    raise exception 'O responsável da família conseguiu ver o pedido do membro.';
  end if;
  perform set_config('request.jwt.claim.sub',member_id::text,true);
  delete from public.account_removal_requests where user_id=member_id;
  if exists(select 1 from public.account_removal_requests) then
    raise exception 'O pedido não foi cancelado.';
  end if;
end;
$$;
rollback;
