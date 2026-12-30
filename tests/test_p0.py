import contextlib
import datetime as dt
import io
import json
import tempfile
import unittest
import urllib.error
import urllib.parse
from pathlib import Path
from unittest.mock import patch

import coletar_candidatos
import exportar_materias as exportar
import manter_ativo
import mesclar
import publicar
from radarialabs.scripts.validate_candidates import validar_lote

DOMINGO = dt.date(2027, 1, 3)


class Edicao(unittest.TestCase):
    def setUp(self):
        pasta = tempfile.TemporaryDirectory()
        self.addCleanup(pasta.cleanup)
        self.raiz = Path(pasta.name)
        self.arquivos = dict(DATA_FILE=self.raiz / 'data.json', ARCHIVE_FILE=self.raiz / 'arquivo_historico.json',
                             INDEX_FILE=str(self.raiz / 'index.html'))
        self.enterContext(patch.multiple(mesclar, **self.arquivos))
        self.enterContext(patch.object(mesclar, 'hoje_brasilia', return_value=DOMINGO))
        self.saida = self.enterContext(contextlib.redirect_stdout(io.StringIO()))
        self.index = Path(mesclar.INDEX_FILE)
        self.index.write_text('<script type="application/json" id="radar-fallback">{}</script>')
        self.lote = self.raiz / 'novos-2027-01-03.json'
        self.lote.write_text('[]')
        self.candidato = dict(id="c1", name="Teste", org="Exemplo")
        self.base = dict(data_checagem="2026-12-27", lancamentos=[], candidatos_semana=[self.candidato])
        for idade in [6, 7, 20, 21]:
            self.base["lancamentos"].append(dict(n=str(idade), d=(DOMINGO-dt.timedelta(days=idade)).isoformat(),
                o='Org', c='modelos', p='dev', l='aberto', s='A', a='B', t='C', f={'n':'Fonte','u':'https://example.org'}))
        mesclar.gravar_json(mesclar.DATA_FILE, self.base)

    def executar(self, *args):
        return mesclar.main(['mesclar.py', str(self.lote), *args])

    def test_janelas_e_copia(self):
        self.assertEqual(self.executar(), 0)
        d = mesclar.ler_json(mesclar.DATA_FILE)
        self.assertEqual([i['n'] for i in d['lancamentos']], ['6','7','20'])
        self.assertEqual([i['n'] for i in mesclar.ler_json(mesclar.ARCHIVE_FILE)], ['21'])
        self.assertIn('últimos 7 dias: 1', self.saida.getvalue())
        self.assertNotIn('enquete_inicio', d)
        self.assertEqual(d, json.loads(mesclar.RE_COPIA.search(self.index.read_text())[2]))

    def test_virada(self):
        corpo = coletar_candidatos.montar_corpo(DOMINGO - dt.timedelta(days=1), sem_rede=True)
        self.assertIn('27/12/2026 a 02/01/2027', corpo)
        self.assertIn(self.lote.name, corpo)

    def test_lote_futuro(self):
        with self.assertRaises(SystemExit):
            mesclar.main(['mesclar.py','novos-2027-01-10.json'])
        with self.assertRaises(SystemExit), contextlib.redirect_stderr(io.StringIO()):
            mesclar.main(['mesclar.py','novos-2027-01-10.json','--hoje','2027-01-10'])
        self.assertEqual(self.base, mesclar.ler_json(mesclar.DATA_FILE))

    def test_sem_gravacao(self):
        self.assertEqual(self.executar('--simular'), 0)
        self.assertEqual(self.base, mesclar.ler_json(mesclar.DATA_FILE))
        self.index.write_text('sem cópia')
        with self.assertRaises(SystemExit):
            self.executar()
        self.assertEqual(self.base, mesclar.ler_json(mesclar.DATA_FILE))
        self.assertFalse(mesclar.ARCHIVE_FILE.exists())

    def test_invalido(self):
        for conteudo in [[{'_exemplo': True}], [{}], [dict(self.base['lancamentos'][0],d='2027-01-04')]]:
            self.lote.write_text(json.dumps(conteudo))
            self.assertEqual(self.executar(), 1)
            self.assertEqual(self.base, mesclar.ler_json(mesclar.DATA_FILE))

    def test_repeticao(self):
        lote = dict(lancamentos=[], candidatos_semana=[self.candidato])
        self.lote.write_text(json.dumps(lote))
        self.assertEqual(self.executar(),1)
        lote['confirmar_repeticao'] = True
        self.lote.write_text(json.dumps(lote))
        self.assertEqual(self.executar(),0)
        self.assertEqual(mesclar.ler_json(mesclar.DATA_FILE)['enquete_inicio'], DOMINGO.isoformat())
        lote['candidatos_semana'][0]['name'] = 'Outra'
        self.lote.write_text(json.dumps(lote))
        self.assertEqual(self.executar(),1)


class Copia(unittest.TestCase):
    agora = dt.datetime(2027, 1, 3, tzinfo=dt.timezone.utc)
    item = dict(slug='teste', titulo='Teste', corpo='Exemplo', publicada_em='2027-01-02T19:00:00-03:00',
                status='publicado', privado='não exportar')

    def test_filtro(self):
        self.assertNotIn('privado', exportar.preparar([self.item], self.agora)[0])
        for troca in [dict(status='rascunho'),dict(status='arquivado'),dict(publicada_em='2027-01-02T22:00:00-03:00'),
                      dict(publicada_em=None),dict(publicada_em='2027-01-02'),dict(corpo='')]:
            with self.assertRaises(ValueError):
                exportar.preparar([dict(self.item,**troca)], self.agora)
        with self.assertRaises(ValueError):
            exportar.preparar([self.item]*2, self.agora)

    def test_paginacao(self):
        def resposta(linhas):
            resposta = io.BytesIO(json.dumps(linhas).encode())
            resposta.headers = {'Content-Range':'0-0/2'}
            return resposta
        with patch('urllib.request.urlopen', side_effect=[resposta([self.item]),resposta([])]):
            with self.assertRaises(ValueError):
                exportar.buscar("https://example.org","teste")
        with patch('urllib.request.urlopen', side_effect=[resposta([self.item]),resposta([dict(self.item,slug="outra")])]):
            self.assertEqual(2, len(exportar.buscar("https://example.org","teste")))

    def test_preservacao(self):
        with tempfile.TemporaryDirectory() as diretorio, patch.object(exportar,'ler_config',return_value=('abcde.supabase.co','sb_publishable_teste')):
            arquivo = Path(diretorio)/'noticias.json'
            inicial = json.dumps({'materias':[{'slug':'original'}]})
            arquivo.write_text(inicial)
            with patch.object(exportar,'ARQUIVO',arquivo), contextlib.redirect_stdout(io.StringIO()):
                for linhas in [[],[self.item],[dict(self.item,status='rascunho')]]:
                    with patch.object(exportar,'buscar',return_value=linhas):
                        self.assertEqual(1, exportar.main([]))
                        self.assertEqual(inicial,arquivo.read_text())

    def test_monitor(self):
        erro = urllib.error.HTTPError('https://example.org',403,'Negado',{},None)
        with patch.object(manter_ativo,'ler_config',return_value=('abcde.supabase.co','sb_publishable_teste')), \
                patch('urllib.request.urlopen',side_effect=erro), contextlib.redirect_stdout(io.StringIO()):
            self.assertEqual(manter_ativo.main(),1)


class Distribuicao(unittest.TestCase):
    def test_artefato(self):
        with tempfile.TemporaryDirectory() as diretorio:
            saida = Path(diretorio)/'site'
            publicar.montar(saida)
            for nome in ['radarialabs','supabase','app-financas-da-casa.html','contafamilia/app','contafamilia/LEIA-ME.md','a-verificar.json','tests','.git','node_modules']:
                self.assertFalse((saida / nome).exists())
            self.assertTrue(list((saida / 'contafamilia/assets').glob('*.js')))
            for nome in publicar.CONFERIR:
                self.assertEqual((saida/nome).read_bytes(), (publicar.RAIZ/nome).read_bytes())

    def test_conferencia_pos_publicacao(self):
        def resposta(url, **kwargs):
            nome = urllib.parse.urlsplit(url).path.lstrip('/')
            return io.BytesIO((publicar.RAIZ / nome).read_bytes())
        with patch('urllib.request.urlopen', side_effect=resposta), contextlib.redirect_stdout(io.StringIO()):
            publicar.conferir(publicar.RAIZ)
        with patch('urllib.request.urlopen', side_effect=lambda *a, **kw: io.BytesIO(b"anterior")), \
                patch('time.sleep'), contextlib.redirect_stdout(io.StringIO()), self.assertRaises(ValueError):
            publicar.conferir(publicar.RAIZ)

    def test_labs(self):
        c = dict(id='ex',title='Teste',published_on='2027-01-02',source_url='https://example.org',
                 source_type='primary',status='approved',category='comparacao',reviewed_by='Teste',
                 reviewed_on='2027-01-03',evidence='Seção 1',versions='A,B',method='Mesma tarefa',limitations='Uma rodada')
        lote = dict(candidates=[c])
        self.assertFalse(validar_lote(lote,DOMINGO)[1])
        self.assertTrue(validar_lote(dict(lote,sample_only=True),DOMINGO)[1])
        for troca in [dict(id=[]),dict(status={}),dict(versions=''),dict(source_type='secondary'),
                      dict(source_url='http://example.org'),dict(published_on='2027-01-04'),dict(reviewed_by='')]:
            self.assertTrue(validar_lote(dict(candidates=[dict(c,**troca)]),DOMINGO)[1])
