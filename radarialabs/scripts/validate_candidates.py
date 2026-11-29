#!/usr/bin/env python3
"""Valida lote experimental de candidatos com biblioteca padrão (sem rede)."""
import datetime
import json
import sys
from pathlib import Path
from urllib.parse import urlparse

REQUIRED = {"id", "title", "source_url", "source_type", "published_on", "status"}
STATES = {"collected", "under_review", "approved", "rejected"}

def validate(path):
    doc = json.loads(Path(path).read_text(encoding="utf-8"))
    if not isinstance(doc, dict) or not isinstance(doc.get("candidates"), list):
        raise ValueError("Esperado objeto com lista 'candidates'")
    errors = []
    ids = set()
    for i, c in enumerate(doc["candidates"], 1):
        prefix = f"candidates[{i}]"
        if not isinstance(c, dict):
            errors.append(f"{prefix}: item não é objeto")
            continue
        missing = REQUIRED - set(c)
        if missing:
            errors.append(f"{prefix}: campos ausentes: {', '.join(sorted(missing))}")
            continue
        if not isinstance(c["id"], str) or not c["id"].strip() or c["id"] in ids:
            errors.append(f"{prefix}: id inválido ou duplicado")
        else:
            ids.add(c["id"])
        if not isinstance(c["title"], str) or not c["title"].strip():
            errors.append(f"{prefix}: título vazio")
        url = urlparse(c["source_url"]) if isinstance(c["source_url"], str) else None
        if not url or url.scheme != "https" or not url.netloc:
            errors.append(f"{prefix}: URL HTTPS inválida")
        if c["source_type"] not in ("primary", "secondary"):
            errors.append(f"{prefix}: tipo de fonte inválido")
        if not isinstance(c["status"], str) or c["status"] not in STATES:
            errors.append(f"{prefix}: status inválido")
        try:
            datetime.date.fromisoformat(c["published_on"])
        except (ValueError, TypeError):
            errors.append(f"{prefix}: data inválida (AAAA-MM-DD)")
    return len(doc["candidates"]), errors

if __name__ == "__main__":
    target = Path(sys.argv[1]) if len(sys.argv) > 1 else Path(__file__).resolve().parents[1] / "data/candidates.example.json"
    try:
        total, errors = validate(target)
    except (OSError, json.JSONDecodeError, ValueError) as exc:
        print(f"ERRO: {exc}", file=sys.stderr)
        sys.exit(1)
    if errors:
        print("\n".join(errors), file=sys.stderr)
        sys.exit(1)
    print(f"OK: {total} candidato(s) válido(s). Exemplo não comprova veracidade da notícia.")
