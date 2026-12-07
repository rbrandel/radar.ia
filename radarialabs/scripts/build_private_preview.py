#!/usr/bin/env python3
"""Montar uma prévia OFFLINE mínima do Radar IA Labs (sem deploy).

Permite APENAS arquivos estáticos da interface e dados fictícios, exige saída
fora do repositório e falha sem modificar produção ou pastas existentes.
Cloudflare Access/autenticação NÃO são implementados por este utilitário.
"""
import argparse
import hashlib
import json
import os
from pathlib import Path
import re
import shutil
import sys
import tempfile

REPO = Path(__file__).resolve().parents[2]
SOURCE = REPO / "radarialabs"
FILES = (
    "index.html",
    "styles.css",
    "app.js",
    "triage.js",
    "review-workflow.js",
    "workspace-backup.mjs",
    "config/settings.example.json",
    "data/candidates.example.json",
    "data/analyses.example.json",
    "data/consolidations.example.json",
    "data/decisions.example.json",
)
GENERATED = ("_headers", "robots.txt")
MAX_SINGLE_BYTES = 2 * 1024 * 1024
SUSPICIOUS = re.compile(
    r"sb_secret_[A-Za-z0-9_-]{6,}|ghp_[A-Za-z0-9_]{10,}|"
    r"github_pat_[A-Za-z0-9_]{10,}|sk-[A-Za-z0-9]{15,}",
    re.IGNORECASE,
)
HEADERS = """/*
  X-Robots-Tag: noindex, nofollow, noarchive
  X-Content-Type-Options: nosniff
  Referrer-Policy: no-referrer
  Cache-Control: no-store
  Permissions-Policy: camera=(), microphone=(), geolocation=(), payment=()
  Content-Security-Policy: default-src 'self'; script-src 'self'; style-src 'self'; img-src 'self' data:; connect-src 'self'; font-src 'self'; object-src 'none'; base-uri 'none'; form-action 'none'; frame-ancestors 'none'
"""
ROBOTS = "User-agent: *\nDisallow: /\n"


def inside(path, parent):
    try:
        path.resolve().relative_to(parent.resolve())
        return True
    except ValueError:
        return False


def check_output_path(out, repo=REPO):
    path = Path(out).expanduser().resolve()
    if inside(path, repo):
        raise ValueError("Saída dentro do repositório proibida (evita vazamento acidental).")
    if path.exists():
        raise ValueError("Destino já existe: use uma pasta nova e vazia, sem sobrescrita.")
    if not path.parent.is_dir():
        raise ValueError("Crie previamente a pasta pai da saída.")
    return path


def inspect_source(source=SOURCE):
    source = Path(source).resolve()
    hashes = {}
    for name in FILES:
        item = source / name
        if item.is_symlink() or not item.is_file() or not inside(item, source):
            raise ValueError("Arquivo de demonstração ausente, link ou fora do diretório: " + name)
        raw = item.read_bytes()
        if len(raw) > MAX_SINGLE_BYTES:
            raise ValueError("Arquivo acima de 2 MB: " + name)
        if SUSPICIOUS.search(raw.decode("utf-8")):
            raise ValueError("Possível chave privada encontrada: " + name)
        hashes[name] = hashlib.sha256(raw).hexdigest()
    settings = json.loads((source / "config/settings.example.json").read_text(encoding="utf-8"))
    candidates = json.loads((source / "data/candidates.example.json").read_text(encoding="utf-8"))
    if settings.get("publication_enabled") is not False:
        raise ValueError("Exemplo de configuração não bloqueia publicação.")
    if candidates.get("sample_only") is not True:
        raise ValueError("Lote de demonstração precisa conter sample_only: true.")
    for name in FILES:
        if name.endswith(".json"):
            json.loads((source / name).read_text(encoding="utf-8"))
    html = (source / "index.html").read_text(encoding="utf-8")
    if "Sem autenticação" not in html or "noindex" not in html:
        raise ValueError("Falta aviso de painel local sem autenticação.")
    return hashes


def check_bundle(folder, hashes):
    expected = set(FILES) | set(GENERATED)
    actual = {str(p.relative_to(folder)).replace(os.sep, "/")
              for p in folder.rglob("*") if p.is_file() or p.is_symlink()}
    if actual != expected:
        raise ValueError("Saída contém arquivos faltantes ou não autorizados: " +
                         ", ".join(sorted(actual ^ expected)))
    for name, digest in hashes.items():
        path = folder / name
        if path.is_symlink() or hashlib.sha256(path.read_bytes()).hexdigest() != digest:
            raise ValueError("Arquivo divergente: " + name)
    if (folder / "_headers").read_text(encoding="utf-8") != HEADERS:
        raise ValueError("Cabeçalhos de defesa ausentes.")
    if (folder / "robots.txt").read_text(encoding="utf-8") != ROBOTS:
        raise ValueError("Aviso para robôs ausente.")
    return len(actual)


def build(out, source=SOURCE):
    hashes = inspect_source(source)
    out = check_output_path(out)
    with tempfile.TemporaryDirectory(prefix="radar-preview-staging-", dir=out.parent) as stage:
        staging = Path(stage)
        for name in FILES:
            dest = staging / name
            dest.parent.mkdir(parents=True, exist_ok=True)
            shutil.copyfile(Path(source) / name, dest, follow_symlinks=False)
        (staging / "_headers").write_text(HEADERS, encoding="utf-8")
        (staging / "robots.txt").write_text(ROBOTS, encoding="utf-8")
        number = check_bundle(staging, hashes)
        os.replace(staging, out)
    return number


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    mode = parser.add_mutually_exclusive_group(required=True)
    mode.add_argument("--check-only", action="store_true", help="Confere fontes sem gerar pasta.")
    mode.add_argument("--out", type=Path, help="Nova pasta fora do repositório; nunca deploy.")
    args = parser.parse_args()
    try:
        if args.check_only:
            result = inspect_source()
            print("PRONTO PARA TESTE: %d arquivos fictícios revisados; nenhum deploy." % len(result))
        else:
            count = build(args.out)
            print("BUNDLE OFFLINE: %d arquivos permitidos em %s" % (count, args.out))
            print("AVISO: cabeçalhos/noindex NÃO autenticam usuários; bloquear todas as URLs antes de hospedar.")
    except (ValueError, OSError, UnicodeError, json.JSONDecodeError) as error:
        print("BLOQUEADO: " + str(error), file=sys.stderr)
        return 1
    return 0


if __name__ == "__main__":
    sys.exit(main())
