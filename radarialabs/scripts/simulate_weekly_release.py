#!/usr/bin/env python3
"""Simula uma edição em pasta temporária usando arquivos reais de origin/main.

NUNCA cria novos-*.json no repositório e NUNCA altera main/produção.
Exige aprovação do TEXTO somente para simulação; publicação continua bloqueada.
Requer git e Python da biblioteca padrão.
"""
import argparse
import datetime as dt
import hashlib
import json
import os
from pathlib import Path
import re
import subprocess
import sys
import tempfile

ROOT = Path(__file__).resolve().parents[2]
FILES = ("mesclar.py", "data.json", "arquivo_historico.json", "index.html")
METRICS = re.compile(r"novos:\s*(\d+)\s*\|\s*atualizados:\s*(\d+)\s*\|\s*enviados ao arquivo:\s*(\d+)")


def git_bytes(ref, path):
    p = subprocess.run(["git", "show", f"{ref}:{path}"], cwd=ROOT, capture_output=True)
    if p.returncode != 0:
        raise ValueError(f"Falha em git show {ref}:{path}: " + p.stderr.decode("utf-8", "replace")[:500])
    return p.stdout


def rev_parse(ref):
    p = subprocess.run(["git", "rev-parse", "--verify", ref], cwd=ROOT, capture_output=True, text=True)
    if p.returncode != 0:
        raise ValueError(f"Ref não encontrada: {ref}. Execute git fetch origin main (sem checkout/merge).")
    return p.stdout.strip()


def validate_draft(draft, edition):
    if not isinstance(draft, dict) or draft.get("edition") != edition or \
       draft.get("draft_only") is not True or \
       draft.get("selection_approved_by_editor") is not True or \
       draft.get("editorial_texts_approved_for_simulation") is not True or \
       draft.get("publication_enabled") is not False or \
       draft.get("publication_authorized") is not False:
        raise ValueError("Gate editorial não aprovado para simulação, ou publicação indevidamente habilitada.")
    items = draft.get("items_for_review")
    if not isinstance(items, list) or not items or len(items) > 500:
        raise ValueError("Lote vazio ou inválido.")
    required = {"d", "n", "o", "c", "p", "l", "s", "a", "t", "f"}
    for i, item in enumerate(items, 1):
        if not isinstance(item, dict) or set(item) != required:
            raise ValueError(f"Item {i} não segue o contrato de 10 campos.")
        if not isinstance(item["d"], str) or dt.date.fromisoformat(item["d"]) > dt.date.fromisoformat(edition):
            raise ValueError(f"Data inválida ou futura no item {i}.")
        if not isinstance(item["f"], dict) or not str(item["f"].get("u", "")).startswith("https://"):
            raise ValueError(f"Fonte primária sem HTTPS no item {i}.")
    return items


def simulate(draft_path, edition, ref):
    draft = json.loads(Path(draft_path).read_text(encoding="utf-8"))
    items = validate_draft(draft, edition)
    revision = rev_parse(ref)
    originals = {name: git_bytes(ref, name) for name in FILES}
    main_data = json.loads(originals["data.json"].decode("utf-8"))
    original_check = main_data.get("data_checagem")
    if original_check and original_check >= edition:
        raise ValueError(f"A main já informa checagem em {original_check}; revise risco de repetição da edição.")
    with tempfile.TemporaryDirectory(prefix="radar-simulacao-isolada-") as tmp:
        scratch = Path(tmp).resolve()
        if scratch == ROOT.resolve() or ROOT.resolve() in scratch.parents:
            raise ValueError("Pasta temporária dentro do repositório é proibida.")
        for name, raw in originals.items():
            (scratch / name).write_bytes(raw)
        payload = scratch / f"novos-{edition}.json"
        payload.write_text(json.dumps(items, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
        before = {p.name: hashlib.sha256(p.read_bytes()).hexdigest() for p in scratch.iterdir()}
        cmd = [sys.executable, "-B", str(scratch / "mesclar.py"), str(payload),
               "--simular", "--hoje", edition]
        outcome = subprocess.run(cmd, cwd=scratch, capture_output=True, text=True, timeout=120)
        after = {p.name: hashlib.sha256(p.read_bytes()).hexdigest() for p in scratch.iterdir()}
        if before != after:
            raise RuntimeError("SIMULAÇÃO REPROVADA: arquivos temporários foram alterados.")
    print("Snapshot origin/main:", revision)
    print("Aprovação de texto para simulação:", draft["editorial_texts_approved_for_simulation"])
    print("Publicação autorizada:", draft["publication_authorized"])
    print("Comando:", "python3 -B mesclar.py novos-" + edition + ".json --simular --hoje " + edition)
    print("==== STDOUT SIMULADOR ORIGINAL ====")
    print(outcome.stdout.rstrip())
    if outcome.stderr:
        print("==== STDERR ====", outcome.stderr.rstrip(), file=sys.stderr)
    if outcome.returncode or "[SIMULAÇÃO]" not in outcome.stdout:
        raise RuntimeError(f"Simulação falhou (exit {outcome.returncode}). Nenhuma publicação.")
    m = METRICS.search(outcome.stdout)
    if m is None:
        raise RuntimeError("Não foi possível confirmar métricas do simulador.")
    add, upd, archived = map(int, m.groups())
    if add != len(items) or upd:
        raise RuntimeError(f"Simulação inconclusiva: {add} novos / {upd} atualizados; esperado {len(items)} novos / 0 atualizados. Revisar duplicidades.")
    print("OK — simulação isolada, sem mutação. Novos:", add, "Atualizados:", upd, "Arquivados:", archived)
    print("AVISO: a simulação NÃO concede autorização de publicação. Gate humano permanece obrigatório.")
    return {"sha": revision, "new": add, "updated": upd, "archived": archived}


def main():
    p = argparse.ArgumentParser(description=__doc__)
    p.add_argument("--draft", type=Path, default=ROOT / "radarialabs/data/edicao-2026-12-20/rascunho-quatro-lancamentos-revisao.json")
    p.add_argument("--edition", default="2026-12-20")
    p.add_argument("--main-ref", default="origin/main")
    args = p.parse_args()
    try:
        simulate(args.draft, args.edition, args.main_ref)
        return 0
    except (ValueError, RuntimeError, OSError, subprocess.TimeoutExpired, json.JSONDecodeError) as err:
        print("BLOQUEADO:", str(err), file=sys.stderr)
        return 1


if __name__ == "__main__":
    sys.exit(main())
