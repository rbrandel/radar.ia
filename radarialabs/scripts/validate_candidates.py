#!/usr/bin/env python3
"""Verificação offline de evidências. Não publica nem faz consultas externas."""
import datetime
import json
import re
import sys
from pathlib import Path
from urllib.parse import urlsplit

ROOT = Path(__file__).resolve().parents[1]
BR = datetime.timezone(datetime.timedelta(hours=-3))
SCHEMA = json.loads((ROOT / "schemas/candidate.schema.json").read_text(encoding="utf-8"))


def data(valor):
    if not isinstance(valor, str) or not re.fullmatch(r"\d{4}-\d{2}-\d{2}", valor):
        return None
    try:
        return datetime.date.fromisoformat(valor)
    except ValueError:
        return None


def endereco(valor):
    if not isinstance(valor, str) or re.search(r'[\s\\<>]', valor):
        return False
    try:
        url = urlsplit(valor)
        return (url.scheme == 'https' and bool(url.hostname) and '.' in url.hostname
                and not url.username and not url.password and url.port != 0)
    except ValueError:
        return False


def validar_lote(doc, hoje):
    if not isinstance(doc, dict) or not isinstance(doc.get("candidates"), list) or not doc["candidates"]:
        raise ValueError("Esperada uma lista não vazia de candidatos")
    if type(doc.get("sample_only", False)) is not bool:
        raise ValueError("sample_only deve ser booleano")
    errors, ids = [], set()
    for i, c in enumerate(doc["candidates"], 1):
        prefix = f"candidates[{i}]"
        if not isinstance(c, dict) or not set(SCHEMA["required"]) <= c.keys():
            errors.append(f"{prefix}: candidato incompleto")
            continue
        for k, v in c.items():
            campo = SCHEMA["properties"].get(k)
            if (not campo or not isinstance(v, str) or len(v.strip()) < campo.get("minLength", 0)
                    or ("enum" in campo and v not in campo["enum"])):
                errors.append(f"{prefix}: campo inválido {k}")
        ident = c["id"]
        if not isinstance(ident, str) or ident.strip() in ids:
            errors.append(f"{prefix}: id inválido ou repetido")
        else:
            ids.add(ident.strip())
        if not endereco(c["source_url"]):
            errors.append(f"{prefix}: URL HTTPS inválida")
        publicacao = data(c["published_on"])
        if not publicacao or publicacao > hoje:
            errors.append(f"{prefix}: data de publicação inválida ou futura")
        if c["status"] == "approved":
            revisao = data(c.get("reviewed_on"))
            if doc.get("sample_only") or c["source_type"] != "primary":
                errors.append(f"{prefix}: aprovação exige fonte primária real")
            if not revisao or not publicacao or not publicacao <= revisao <= hoje:
                errors.append(f"{prefix}: data de revisão inválida")
            for campo in ("reviewed_by", "evidence"):
                if not isinstance(c.get(campo), str) or not c[campo].strip():
                    errors.append(f"{prefix}: aprovação exige {campo}")
            if c.get("category") == "comparacao":
                for campo in ("versions", "method", "limitations"):
                    if not isinstance(c.get(campo), str) or not c[campo].strip():
                        errors.append(f"{prefix}: comparação exige {campo}")
    return len(doc["candidates"]), errors


def validate(path):
    doc = json.loads(Path(path).read_text(encoding="utf-8"))
    return validar_lote(doc, datetime.datetime.now(BR).date())


if __name__ == "__main__":
    try:
        total, errors = validate(sys.argv[1] if len(sys.argv) > 1 else ROOT / "data/candidates.example.json")
    except (OSError, ValueError) as exc:
        sys.exit(f"ERRO: {exc}")
    if errors:
        sys.exit("\n".join(errors))
    print(f"OK: {total} candidato(s). Validação estrutural. Exige conferência humana das fontes.")
