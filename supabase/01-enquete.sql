-- Referência para banco NOVO. Não substitui um esquema em produção.
begin;
create table public.rodadas (
    codigo text primary key,
    inicio date not null unique,
    candidatos text[] not null check (cardinality(candidatos) between 1 and 20),
    check (codigo = to_char(inicio::timestamp, 'IYYY-"W"IW')),
    exclude using gist (daterange(inicio, inicio + 7, '[)') with &&)
);
create table public.votos (
    rodada text not null references public.rodadas(codigo),
    usuario uuid not null references auth.users(id) on delete cascade,
    candidato text not null,
    primary key (rodada, usuario)
);
alter table public.rodadas enable row level security;
alter table public.votos enable row level security;
revoke all on public.rodadas, public.votos from public, anon, authenticated;

create function public.estado_votos(p_rodada text, p_candidatos text[])
returns jsonb language sql stable security definer set search_path = '' as $$
    select jsonb_build_object(
        'totais', coalesce((select jsonb_object_agg(candidato, total) from
            (select candidato, count(*) as total from public.votos
             where rodada = p_rodada and candidato = any(p_candidatos)
             group by candidato) as t), '{}'::jsonb),
        'meu_voto', (select candidato from public.votos
                     where rodada = p_rodada and usuario = auth.uid()));
$$;

create function public.votar(p_rodada text, p_candidato text)
returns void language plpgsql security definer set search_path = '' as $$
begin
    if auth.uid() is null or not exists (
        select 1 from public.rodadas where codigo = p_rodada
        and (now() at time zone 'America/Sao_Paulo')::date between inicio and inicio + 6
        and p_candidato = any(candidatos)
    ) then raise exception 'Voto fora da rodada autorizada'; end if;
    insert into public.votos (rodada, usuario, candidato) values (p_rodada, auth.uid(), p_candidato)
    on conflict (rodada, usuario) do update set candidato = excluded.candidato;
end;
$$;

create function public.remover_voto(p_rodada text)
returns void language sql security definer set search_path = '' as $$
    delete from public.votos v using public.rodadas r
    where v.rodada = r.codigo and v.rodada = p_rodada and usuario = auth.uid()
      and (now() at time zone 'America/Sao_Paulo')::date between inicio and inicio + 6;
$$;
revoke all on function public.estado_votos(text,text[]), public.votar(text,text),
    public.remover_voto(text) from public, anon, authenticated;
grant execute on function public.estado_votos(text,text[]) to anon, authenticated;
grant execute on function public.votar(text,text), public.remover_voto(text) to authenticated;
commit;
