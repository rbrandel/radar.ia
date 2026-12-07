#!/usr/bin/env python3
"""Teste de acesso ANÔNIMO à URL da homologação: nunca utiliza credenciais.

Execute apenas depois de o responsável confirmar a configuração Cloudflare
Access (ou equivalente). A presença de noindex/CSP não é autenticação.
"""
import argparse
from urllib.request import build_opener, HTTPRedirectHandler, Request
from urllib.error import HTTPError, URLError
from urllib.parse import urlsplit, urljoin
import sys

REQUIRED_PROTECTED = (
    "/", "/index.html", "/app.js", "/triage.js",
    "/review-workflow.js", "/workspace-backup.mjs", "/styles.css",
    "/config/settings.example.json",
    "/data/candidates.example.json", "/data/analyses.example.json",
    "/data/consolidations.example.json", "/data/decisions.example.json",
)
SHOULD_NOT_EXIST = (
    "/data/edicao-2026-12-06/lote-selecionados.json",
    "/scripts/build_private_preview.py",
    "/docs/plano-etapa4-homologacao-protegida.md",
    "/tests/test_private_preview.py",
)

class NoRedirect(HTTPRedirectHandler):
    def redirect_request(self, request, fp, code, msg, headers, newurl):
        return None

def validate_base(base, allowed_host):
    parsed = urlsplit(base)
    if parsed.scheme != "https" or not parsed.hostname or parsed.username or parsed.password:
        raise ValueError("É necessário hostname HTTPS sem credenciais.")
    if parsed.path not in ("", "/") or parsed.query or parsed.fragment:
        raise ValueError("Forneça a URL-raiz da homologação, sem caminho ou parâmetros.")
    if not allowed_host or "." not in allowed_host or "/" in allowed_host:
        raise ValueError("Informe explicitamente o host do provedor de login autorizado.")
    return parsed.scheme + "://" + parsed.netloc + "/"

def classify(status, location, base, login_host, excluded=False):
    if status in (401, 403):
        return "BLOQUEADO"
    if status == 404 and excluded:
        return "NÃO EXISTE"
    if status in (301, 302, 303, 307, 308) and location:
        dest = urlsplit(urljoin(base, location))
        source = urlsplit(base)
        allowed = (dest.scheme == "https" and
                   (dest.hostname == login_host or
                    (dest.hostname == source.hostname and
                     dest.path.startswith("/cdn-cgi/access/"))))
        if allowed:
            return "LOGIN"
    return "EXPOSIÇÃO/PENDÊNCIA"

def inspect(base, login_host):
    base = validate_base(base, login_host)
    opener = build_opener(NoRedirect())
    failures = []
    for path in REQUIRED_PROTECTED + SHOULD_NOT_EXIST:
        request = Request(urljoin(base, path.lstrip("/")),
                          headers={"User-Agent": "Radar-Labs-Security-Smoke/1.0",
                                   "Cache-Control": "no-cache"},
                          method="GET")
        try:
            response = opener.open(request, timeout=8)
            status, location = response.status, response.headers.get("Location")
            response.close()
        except HTTPError as error:
            status, location = error.code, error.headers.get("Location")
            error.close()
        except (URLError, TimeoutError, OSError) as error:
            failures.append((path, "ERRO DE REDE"))
            continue
        result = classify(status, location, base, login_host, path in SHOULD_NOT_EXIST)
        print(path, status, result)
        if result == "EXPOSIÇÃO/PENDÊNCIA":
            failures.append((path, "HTTP " + str(status)))
    if failures:
        print("REPROVADO: verifique endpoints anônimos ou indisponíveis.", file=sys.stderr)
        return 1
    print("PASSOU: nenhum recurso da lista foi entregue anonimamente. Falta testar login autorizado.")
    return 0

def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--base", required=True, help="URL-raiz HTTPS do staging protegido")
    parser.add_argument("--login-host", required=True, help="Hostname exato do login autorizado (sem https://)")
    args = parser.parse_args()
    try:
        return inspect(args.base, args.login_host)
    except ValueError as error:
        print("REPROVADO: " + str(error), file=sys.stderr)
        return 1

if __name__ == "__main__":
    sys.exit(main())
