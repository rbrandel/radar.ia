// PostgreSQL em memória. Somente auth.uid() e auth.users são simulados.
const test = require('node:test');
const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { PGlite } = require('@electric-sql/pglite');

test('permissões, agenda, histórico e enquete em banco novo', async (t) => {
    const db = new PGlite();
    t.after(() => db.close());
    const admin = '00000000-0000-0000-0000-000000000001';
    const leitor = '00000000-0000-0000-0000-000000000002';
    const scalar = async sql => Object.values((await db.query(sql)).rows[0])[0];
    const login = async id => db.exec(`reset role; set role authenticated; set radar.uid = '${id}';`);
    await db.exec(`
        create role anon;
        create role authenticated;
        create schema auth;
        create table auth.users (id uuid primary key);
        create function auth.uid() returns uuid language sql stable as
          $$ select nullif(current_setting('radar.uid',true),'')::uuid $$;
        insert into auth.users values ('${admin}'), ('${leitor}');
    `);
    for (const file of ['01-enquete','03-materias','auditoria']) {
        await db.exec(readFileSync('supabase/' + file + '.sql','utf8'));
    }
    await db.exec(`
        insert into public.administradores values ('${admin}');
        insert into public.rodadas select to_char(d,'IYYY-"W"IW'), d, array['c1','c2']
        from (select (now() at time zone 'America/Sao_Paulo')::date d) as hoje;
    `);
    const semana = await scalar('select codigo from public.rodadas');
    const voto = id => `select votar('${semana}','${id}')`;
    const estado = () => scalar(`select estado_votos('${semana}',array['c1','c2'])`);
    const inserir = `insert into materias (slug,titulo,chamada,corpo,autor,status,publicada_em)
        select s, 'Título','Chamada de teste',repeat('Teste',12),'Autor',
        case s when 'rascunho' then s else 'publicado' end,
        case s when 'futura' then now()+interval '1 day' end
        from unnest(array['aberta','futura','rascunho']) as s`;
    await db.exec('set role anon');
    await assert.rejects(db.exec(inserir), /permission denied/);
    await assert.rejects(db.exec(voto('c1')), /permission denied/);
    await assert.rejects(db.exec('select * from materias_historico'), /permission denied/);
    await login(leitor);
    assert.equal(await scalar('select sou_admin()'), false);
    await assert.rejects(db.exec(inserir), /row-level security/);
    await assert.rejects(db.exec('select * from votos'), /permission denied/);
    await assert.rejects(db.exec('select * from administradores'), /permission denied/);
    await assert.rejects(db.exec(voto('x')), /fora da rodada/);
    await assert.rejects(db.exec("select votar('2000-W01','c1')"), /fora da rodada/);
    await db.exec(voto('c1'));
    await db.exec(voto('c2'));
    assert.deepEqual(await estado(), {totais:{c2:1},meu_voto:'c2'});
    await login(admin);
    assert.equal(await scalar('select sou_admin()'), true);
    assert.deepEqual(await estado(), {totais:{c2:1},meu_voto:null});
    await db.exec(inserir);
    await db.exec("update materias set titulo='Atualizada' where slug='aberta'");
    await assert.rejects(db.exec("update materias set slug='alterado' where slug='aberta'"), /permanente/);
    assert.equal(await scalar("select count(*)::int from materias_historico"),4);
    await db.exec("reset role; reset radar.uid; set role anon");
    assert.deepEqual((await db.query("select slug from materias")).rows,[{slug:'aberta'}]);
    assert.deepEqual(await estado(),{totais:{c2:1},meu_voto:null});
    await login(leitor);
    assert.equal(await scalar("select count(*)::int from materias_historico"),0);
    assert.equal((await db.query("update materias set titulo='Mudança'")).affectedRows,0);
    await db.exec(`select remover_voto('${semana}')`);
    assert.deepEqual(await estado(),{totais:{},meu_voto:null});
    await login(admin);
    await db.exec("update materias set status='arquivado' where slug='aberta'");
    await login(leitor);
    assert.equal(await scalar("select count(*)::int from materias"),0);
});
