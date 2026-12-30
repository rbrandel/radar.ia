-- Referência para banco NOVO. Executar como proprietário das tabelas.
begin;
create table public.administradores (
    usuario uuid primary key references auth.users(id) on delete cascade
);
create table public.materias (
    id uuid primary key default gen_random_uuid(),
    slug varchar(80) unique not null check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
    titulo varchar(140) not null check (length(trim(titulo)) >= 3),
    chamada varchar(240) not null default '',
    corpo text not null default '' check (length(corpo) <= 40000),
    categoria varchar(30) not null default 'novidade',
    tags text[] not null default '{}' check (cardinality(tags) <= 8),
    fontes jsonb not null default '[]' check (jsonb_array_length(fontes) <= 12),
    capa_url varchar(500) check (capa_url like 'https://%'),
    autor varchar(80) not null,
    status text not null default 'rascunho' check (status in ('publicado','rascunho','arquivado')),
    publicada_em timestamptz,
    conferido_em date,
    destaque boolean not null default false,
    criado_em timestamptz not null default now(),
    atualizado_em timestamptz not null default now(),
    check (status <> 'publicado' or
        (publicada_em is not null and length(trim(chamada)) >= 10 and length(trim(corpo)) >= 50))
);
create index materias_publicadas on public.materias (destaque desc, publicada_em desc)
    where status = 'publicado';
create table public.materias_historico (
    id uuid primary key default gen_random_uuid(),
    materia_id uuid not null references public.materias(id),
    versao integer not null,
    acao text not null,
    dados jsonb not null,
    alterado_por uuid,
    alterado_em timestamptz not null default now(),
    unique (materia_id, versao)
);

alter table public.administradores enable row level security;
alter table public.materias enable row level security;
alter table public.materias_historico enable row level security;
revoke all on public.administradores, public.materias, public.materias_historico from public, anon, authenticated;
create function public.sou_admin() returns boolean
language sql stable security definer set search_path = '' as $$
    select exists (select 1 from public.administradores where usuario = auth.uid());
$$;
revoke all on function public.sou_admin() from public, anon, authenticated;
grant execute on function public.sou_admin() to authenticated;
grant select on public.materias to anon, authenticated;
grant insert, update on public.materias to authenticated;
grant select on public.materias_historico to authenticated;
create policy leitura on public.materias for select to anon, authenticated
    using (status = 'publicado' and publicada_em <= now());
create policy edicao on public.materias for all to authenticated
    using (public.sou_admin()) with check (public.sou_admin());
create policy historico on public.materias_historico for select to authenticated
    using (public.sou_admin());

create function public.preparar_materia() returns trigger
language plpgsql set search_path = '' as $$
begin
    if tg_op = 'UPDATE' then
        if old.publicada_em <= now() and new.slug <> old.slug then
            raise exception 'Endereço de matéria publicada é permanente';
        end if;
        new.id := old.id;
        new.criado_em := old.criado_em;
        if old.publicada_em <= now() and new.publicada_em is distinct from old.publicada_em then
            raise exception 'Uma matéria publicada não pode ser reagendada';
        end if;
    else
        new.criado_em := now();
    end if;
    if new.status = 'publicado' and new.publicada_em is null then new.publicada_em := now(); end if;
    new.atualizado_em := clock_timestamp();
    return new;
end;
$$;
create function public.registrar_versao() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
    insert into public.materias_historico (materia_id, versao, acao, dados, alterado_por)
        select new.id, coalesce(max(versao),0) + 1,
               case when tg_op = 'INSERT' then 'criada' else 'editada' end,
               to_jsonb(new), auth.uid()
        from public.materias_historico where materia_id = new.id;
    return new;
end;
$$;
revoke all on function public.preparar_materia(), public.registrar_versao() from public, anon, authenticated;
create trigger preparar before insert or update on public.materias
    for each row execute function public.preparar_materia();
create trigger registrar after insert or update on public.materias
    for each row execute function public.registrar_versao();
commit;
