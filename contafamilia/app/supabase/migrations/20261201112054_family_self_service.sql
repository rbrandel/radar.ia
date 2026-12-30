create table public.financial_preferences (
  household_id uuid not null references public.households(id) on delete cascade,
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  income text not null check (income in ('fixa','variavel')),
  reserve text not null check (reserve in ('sim','nao')),
  priority text not null check (priority in ('organizar','cartao','reserva','investir')),
  primary key (household_id,user_id)
);
alter table public.financial_preferences enable row level security;
revoke all on public.financial_preferences from public, anon, authenticated;
grant select, delete, insert (household_id,user_id,income,reserve,priority),
  update (household_id,user_id,income,reserve,priority) on public.financial_preferences to authenticated;
create policy own_financial_preferences on public.financial_preferences for all to authenticated
  using (user_id = (select auth.uid()) and household_id in (select app_private.member_households()))
  with check (user_id = (select auth.uid()) and household_id in (select app_private.member_households()));

create table public.account_removal_requests (
  user_id uuid primary key default auth.uid() references auth.users(id) on delete cascade,
  requested_at timestamptz not null default now()
);
alter table public.account_removal_requests enable row level security;
revoke all on public.account_removal_requests from public,anon,authenticated;
grant select,delete,insert (user_id) on public.account_removal_requests to authenticated;
create policy own_removal_request on public.account_removal_requests for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));

create table app_private.household_invites (
  token_hash bytea primary key,
  household_id uuid not null references public.households(id) on delete cascade,
  email text not null,
  created_by uuid not null references auth.users(id) on delete cascade,
  expires_at timestamptz not null default now() + interval '48 hours',
  accepted_at timestamptz
);
alter table app_private.household_invites enable row level security;
revoke all on app_private.household_invites from public,anon,authenticated;
create index household_invites_household_id on app_private.household_invites(household_id);
create index household_invites_created_by on app_private.household_invites(created_by);

create function app_private.create_household_invite(target_household uuid, invite_email text) returns uuid
language plpgsql security definer set search_path = ''
as $$
declare
  token uuid := gen_random_uuid();
  account uuid := auth.uid();
begin
  if account is null or not exists (
    select 1 from public.household_members
    where household_id=target_household and user_id=account and role='owner'
  ) then raise exception 'Somente o responsável da família pode criar convites.' using errcode='42501'; end if;
  if invite_email is null or length(btrim(invite_email)) > 254
     or btrim(invite_email) !~ '^[^[:space:]@]+@[^[:space:]@]+\.[^[:space:]@]+$' then
    raise exception 'Informe um endereço de e-mail válido.';
  end if;
  insert into app_private.household_invites(token_hash,household_id,email,created_by)
  values (sha256(convert_to(token::text,'UTF8')),target_household,lower(btrim(invite_email)),account);
  return token;
end;
$$;

create function app_private.accept_household_invite(invite_token uuid) returns uuid
language plpgsql security definer set search_path = ''
as $$
declare
  account uuid := auth.uid();
  verified_email text;
  family uuid;
begin
  select lower(email) into verified_email from auth.users where id=account and email_confirmed_at is not null;
  update app_private.household_invites i set accepted_at=now()
    where i.token_hash=sha256(convert_to(invite_token::text,'UTF8'))
      and i.email=verified_email and i.expires_at>now() and i.accepted_at is null
      and exists (select 1 from public.household_members m
        where m.household_id=i.household_id and m.user_id=i.created_by and m.role='owner')
  returning i.household_id into family;
  if family is null then raise exception 'Convite inválido, vencido ou emitido para outro e-mail.' using errcode='42501'; end if;
  insert into public.household_members(household_id,user_id,role) values(family,account,'member')
  on conflict do nothing;
  return family;
end;
$$;

create function public.create_household_invite(target_household uuid, invite_email text) returns uuid
language sql security invoker set search_path = ''
as $$ select app_private.create_household_invite(target_household,invite_email); $$;

create function public.accept_household_invite(invite_token uuid) returns uuid
language sql security invoker set search_path = ''
as $$ select app_private.accept_household_invite(invite_token); $$;

revoke all on function app_private.create_household_invite(uuid,text), app_private.accept_household_invite(uuid),
  public.create_household_invite(uuid,text), public.accept_household_invite(uuid) from public,anon,authenticated;
grant execute on function app_private.create_household_invite(uuid,text), app_private.accept_household_invite(uuid),
  public.create_household_invite(uuid,text), public.accept_household_invite(uuid) to authenticated;
