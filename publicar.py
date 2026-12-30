"""Monta o site por lista de inclusão e confere a versão entregue pelo Pages."""
import argparse
import datetime
import re
import shutil
import time
import urllib.request
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from tempfile import TemporaryDirectory

from exportar_materias import preparar
import mesclar
from manter_ativo import ler_config, normalizar_url

RAIZ = Path(__file__).resolve().parent
ARQUIVOS = (
    "index.html", "app.js", "styles.css", "db.js", "config.js", "data.json",
    "noticias.json", "materia.html", "materia.js", "materias.js", "novidades.js",
    "admin.html", "admin.js", "utl/index.html", "utl/encurtador-url.js",
    "utl/amigo-secreto.html", "utl/amigo.html", "qrcode.html", "CNAME",
    "contafamilia/index.html",
)
CONFERIR = ("data.json", "index.html", "noticias.json", "app.js", "styles.css", "admin.html", "admin.js", "materias.js", "contafamilia/index.html")


def validar():
    d = mesclar.ler_json(mesclar.DATA_FILE)
    ref = mesclar.data_valida(d["data_checagem"])
    if not ref or ref > mesclar.hoje_brasilia() or d["janela_dias"] != 21:
        raise ValueError("Janela ou data do catálogo inválida")
    if not isinstance(d["lancamentos"], list):
        raise ValueError("Lista de lançamentos inválida")
    vistos = set()
    for item in d["lancamentos"]:
        _, erros, avisos = mesclar.validar_item(item, "catálogo", ref, 21)
        if erros or avisos or mesclar.chave(item) in vistos:
            raise ValueError(erros or avisos or "Lançamento duplicado")
        vistos.add(mesclar.chave(item))
    if d.get("enquete_inicio") == d["data_checagem"]:
        _, erros = mesclar.validar_candidatos(d["candidatos_semana"], "enquete")
        if erros:
            raise ValueError(erros)
    if mesclar.preparar_copia(d) != (RAIZ / "index.html").read_text(encoding="utf-8"):
        raise ValueError("Cópia embutida divergente")
    url, chave = ler_config()
    if (url or chave) and not (normalizar_url(url) and chave.startswith("sb_publishable_")):
        raise ValueError("Configuração pública inválida")
    materias = mesclar.ler_json(RAIZ / "noticias.json")["materias"]
    if not isinstance(materias, list):
        raise ValueError("Cópia de matérias inválida")
    preparar([{"status": "publicado", **m} for m in materias], datetime.datetime.now(datetime.timezone.utc))


def montar(destino):
    validar()
    destino.mkdir(exist_ok=False)
    fontes = [RAIZ / nome for nome in ARQUIVOS]
    # A main também hospeda o build estático do Minha Conta Família.
    # Manter o endereço existente, sem copiar fontes, migrações ou o app legado.
    familia = RAIZ / "contafamilia"
    assets = sorted(f for f in (familia / "assets").iterdir()
                    if re.fullmatch(r"[A-Za-z0-9_.-]+\.(js|css|svg|png|webp|woff2)", f.name))
    refs = re.findall(r'(?:src|href)="\./assets/([^"]+)"', (familia / "index.html").read_text(encoding="utf-8"))
    if not refs or not set(refs) <= {a.name for a in assets}:
        raise ValueError("Build da Conta Família incompleto")
    fontes.extend(assets)
    for pasta in ("materiais", "img_radar"):
        for f in (RAIZ / pasta).iterdir():
            if re.fullmatch(r"[\w.-]+\.(png|jpe?g|webp|xlsx)", f.name):
                fontes.append(f)
    for fonte in fontes:
        if fonte.resolve() != fonte or not fonte.is_file():
            raise ValueError(f"Entrada inválida: {fonte.name}")
        saida = destino / fonte.relative_to(RAIZ)
        saida.parent.mkdir(parents=True, exist_ok=True)
        shutil.copyfile(fonte, saida)


def conferir(destino):
    dominio = (destino / "CNAME").read_text().strip()
    if dominio != "rodrigobrandelero.ia.br":
        raise ValueError("Confirme o domínio antes de conferir o site")
    for tentativa in range(8):
        try:
            for nome in CONFERIR:
                url = f"https://{dominio}/{nome}?revisao={time.time_ns()}"
                esperado = (destino / nome).read_bytes()
                with urllib.request.urlopen(url, timeout=10) as resposta:
                    if resposta.read(len(esperado) + 1) != esperado:
                        raise ValueError(f"Versão diferente em {nome}")
            print("Versão pública conferida.")
            return
        except (OSError, ValueError) as erro:
            if tentativa == 7:
                raise
            print("Aguardando propagação:", erro)
            time.sleep(15)


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    modos = parser.add_mutually_exclusive_group()
    modos.add_argument("--conferir", action="store_true")
    modos.add_argument("--local", action="store_true", help="servir uma cópia local restrita ao site")
    args = parser.parse_args()
    destino = RAIZ / "_site"
    if args.local:
        with TemporaryDirectory(dir=RAIZ, prefix="_preview-") as temp:
            site = Path(temp) / "site"
            montar(site)
            handler = partial(SimpleHTTPRequestHandler, directory=str(site))
            with ThreadingHTTPServer(("127.0.0.1", 3000), handler) as servidor:
                print("Radar local em http://127.0.0.1:3000. Reinicie para atualizar a cópia.")
                servidor.serve_forever()
    elif args.conferir:
        conferir(destino)
    else:
        montar(destino)
