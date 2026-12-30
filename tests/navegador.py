"""Ensaio local opcional, com Playwright e Chromium. Nunca acessa a rede."""
import datetime
import json
import mimetypes
import shutil
from pathlib import Path
from urllib.parse import urlparse

from playwright.sync_api import sync_playwright

RAIZ = Path(__file__).resolve().parents[1]
BASE = 'https://radar.test/'
DOMINGO = datetime.date(2027, 1, 3)


def testar(browser):
    pg = browser.new_page(locale='pt-BR', timezone_id='Asia/Tokyo')
    pg.set_default_timeout(3500)
    pg.clock.install(time=datetime.datetime.fromisoformat('2027-01-03T05:00:00+00:00'))
    erros, consultas = [], []
    pg.on('pageerror', lambda erro: erros.append(str(erro)))
    modo = 'real'
    dados = json.loads((RAIZ/'data.json').read_text())
    dados.update(data_checagem=DOMINGO.isoformat(), edicao='Ensaio local', enquete_inicio=DOMINGO.isoformat())
    dados['candidatos_semana'] = [dict(id=c, name=c, org='Simulação') for c in ['c1','c2']]
    dados['lancamentos'] = [dict(n=str(i), o='Exemplo', c='modelos', p='dev', l='aberto') for i in range(4)]
    for idade, item in zip([0, 6, 7, 20], dados['lancamentos']):
        item['d'] = (DOMINGO - datetime.timedelta(days=idade)).isoformat()

    requisicoes = []
    def atender(rota):
        req = rota.request
        url = urlparse(req.url)
        if url.hostname != 'radar.test' or req.method != 'GET':
            if modo == 'editor' and url.hostname.endswith('.supabase.co'):
                requisicoes.append((req.method, url.path))
                respostas = {
                    '/auth/v1/otp': {},
                    '/auth/v1/verify': dict(access_token='simulacao', refresh_token='simulacao'),
                    '/rest/v1/rpc/sou_admin': True,
                    '/rest/v1/materias': []
                }
                return rota.fulfill(json=respostas[url.path])
            if url.path.endswith('/estado_votos'):
                consultas.append(req.post_data_json)
                return rota.fulfill(json={'totais': {}, 'meu_voto': None})
            return rota.abort()
        if url.path == '/config.js' and modo == 'local':
            return rota.fulfill(body='window.RADAR_CONFIG={}',content_type='application/javascript')
        if url.path == '/data.json':
            if modo == 'falha':
                return rota.abort()
            if modo != 'real':
                return rota.fulfill(json=dados)
        arq = (RAIZ/(url.path.lstrip('/') or 'index.html')).resolve()
        if not arq.is_relative_to(RAIZ) or not arq.is_file():
            return rota.abort()
        return rota.fulfill(body=arq.read_bytes(),content_type=mimetypes.guess_type(str(arq))[0])

    pg.route('**/*', atender)
    def abrir():
        pg.goto(BASE,wait_until='networkidle')
        pg.wait_for_function('document.getElementById("syncText").textContent !== "Carregando dados..."')
    for w,h in [(320,568),(360,800),(390,844),(640,360),(768,1024),(1024,768),(1366,768)]:
        pg.set_viewport_size(dict(width=w,height=h))
        abrir()
        assert pg.evaluate('document.documentElement.scrollWidth <= innerWidth'), w
    consultas.clear()
    modo = 'falha'
    abrir()
    assert 'Cópia local' in pg.inner_text('#syncText')
    modo = 'remoto'
    abrir()
    assert consultas[-1]['p_rodada'] == '2026-W53', consultas
    assert 'Últimos 7 dias\n2' in pg.inner_text('#kpiContainer')
    modo = 'local'
    abrir()
    for id in ['c1', 'c2']:
        pg.locator(f'[data-vote="{id}"]').evaluate('(el) => el.click()')
    votos = pg.locator('[data-vote][aria-pressed=true]')
    assert votos.count() == 1 and votos.first.get_attribute('data-vote') == 'c2'
    abrir()
    assert votos.count() == 1
    pg.clock.fast_forward(7*86400000)
    assert pg.locator('[data-vote]').count() == 0
    assert 'Aguardando edição' in pg.inner_text('#syncText')
    dados['enquete_inicio'] = dados['data_checagem'] = '2027-01-10'
    abrir()
    assert pg.locator('[data-vote]').count() and not votos.count()
    modo = 'editor'
    pg.goto(BASE + 'admin.html')
    pg.fill('#loginEmail', 'editor@example.org')
    pg.click('#btnEnviarLink')
    pg.fill('#loginCodigo', '123456')
    pg.click('#formCodigo button')
    pg.click('#btnNova')
    requisicoes.clear()
    pg.click('#btnValidar')
    assert 'título' in pg.inner_text('#resultadoValidacao')
    pg.fill('#fTitulo', 'Ensaio editorial')
    pg.fill('#fChamada', 'Esta chamada é um teste local.')
    pg.fill('#fCorpo', 'Exemplo de texto para validar os campos e conferir a matéria em ambiente isolado.')
    pg.click('#btnValidar')
    assert 'Inclua a fonte' in pg.inner_text('#resultadoValidacao')
    pg.click('#abaEditar')
    pg.click('#btnAddFonte')
    pg.fill('[data-f="u"]', 'https://example.org')
    pg.fill('#fConferido', '2027-01-03')
    pg.click('#btnValidar')
    assert 'Campos conferidos' in pg.inner_text('#resultadoValidacao')
    assert pg.inner_text('#previaArea h1') == 'Ensaio editorial'
    pg.click('#abaEditar')
    assert pg.input_value('#fStatus') == 'rascunho'
    pg.select_option('#fStatus', 'publicado')
    dialogos = []
    def cancelar(dialogo):
        dialogos.append(dialogo.message)
        dialogo.dismiss()
    pg.on('dialog', cancelar)
    pg.click('#btnSalvar')
    assert dialogos and not requisicoes, (dialogos, requisicoes)
    assert not erros, erros
    print('OK: login simulado, validação editorial e cancelamento sem gravação.')
    print('OK: sete telas, cópia local, semana ISO, filtro de sete dias, voto único, expiração e nova rodada.')


if __name__ == '__main__':
    with sync_playwright() as p:
        browser = p.chromium.launch(executable_path=shutil.which('chromium'))
        testar(browser)
        browser.close()
