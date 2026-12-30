"""Verificação pública em navegador limpo, sem login, votos nem envio de formulários."""
import shutil
from urllib.parse import urlsplit

from playwright.sync_api import sync_playwright

SITE = 'https://rodrigobrandelero.ia.br/'


def conferir(browser, site=SITE):
    pagina = browser.new_page(locale='pt-BR', timezone_id='America/Sao_Paulo',
                              viewport={'width': 390, 'height': 844})
    pagina.set_default_timeout(20000)
    erros = []
    pagina.on('pageerror', lambda e: erros.append(str(e)))

    def leitura(rota):
        req = rota.request
        url = urlsplit(req.url)
        if req.method == 'GET' and url.netloc == urlsplit(site).netloc:
            return rota.fallback()
        if url.scheme == 'https' and (url.hostname or '').endswith('.supabase.co'):
            if req.method == 'GET' and url.path == '/rest/v1/materias':
                return rota.fallback()
            if req.method == 'POST' and url.path == '/rest/v1/rpc/estado_votos':
                return rota.fallback()
        return rota.abort()

    pagina.route('**/*', leitura)
    pagina.goto(site, wait_until='domcontentloaded')
    pagina.wait_for_selector('#searchInput:enabled', state='attached')
    assert 'Cópia local' not in pagina.inner_text('#syncText'), 'Catálogo indisponível'
    assert pagina.evaluate('document.documentElement.scrollWidth <= innerWidth')
    print('Catálogo carregado e cabeçalho sem transbordamento em 390 px.')
    pagina.click('[data-tab="materias"]')
    chamada = pagina.locator('#materiasLista a').first
    chamada.wait_for()
    print(pagina.inner_text('#materiasContagem'))
    assert not pagina.inner_text('#materiasAviso').strip(), 'Matérias em modo de contingência'
    titulo = chamada.locator('h3').inner_text().strip()
    chamada.click()
    pagina.wait_for_selector('#materiaTitulo:visible')
    assert pagina.inner_text('#materiaTitulo').strip() == titulo
    assert pagina.inner_text('#materiaCorpo').strip()
    assert not pagina.inner_text('#materiaAviso').strip(), 'Artigo em modo de contingência'
    print('Artigo aberto com o mesmo título da lista e conteúdo disponível.')
    pagina.goto(site+'admin.html', wait_until='domcontentloaded')
    pagina.wait_for_selector('#loginEmail:visible')
    assert pagina.is_enabled('#btnEnviarLink')
    assert pagina.locator('#btnValidar').count() == 1
    assert not pagina.is_visible('#vEditor')
    assert not erros, 'Erro de JavaScript durante a navegação'
    print('Login disponível e editor oculto enquanto não houver autenticação.')
    pagina.close()


if __name__ == '__main__':
    with sync_playwright() as pw:
        chrome = shutil.which('google-chrome') or shutil.which('chromium')
        navegador = pw.chromium.launch(executable_path=chrome)
        conferir(navegador)
        navegador.close()
