#!/usr/bin/env python3
"""Portão editorial para a publicação semanal. Não substitui mesclar.py."""
import argparse
import datetime as dt
import hashlib
import json
from pathlib import Path
import re
import subprocess
import sys
import time
import urllib.request

import mesclar

BRT = dt.timezone(dt.timedelta(hours=-3))
ROOT = Path(__file__).resolve().parent
PORTAL = "https://rodrigobrandelero.ia.br/"
OWNER = "Rodrigo Brandelero"
FIELDS = {"edicao", "status", "aprovado_por", "aprovado_em", "arquivo", "sha256"}
HASH = re.compile(r"^[0-9a-f]{64}$")


class GateError(Exception):
    pass


def read(path):
    try:
        return json.loads(path.read_text(encoding="utf-8"))
    except (OSError, ValueError) as exc:
        raise GateError(f"Não foi possível ler {path.name}: {exc}") from exc


def digest(path):
    return hashlib.sha256(path.read_bytes()).hexdigest()


def date_paths(root, day):
    return (root / f"novos-{day}.json",
            root / "publicacao" / "aprovacoes" / f"{day}.json",
            root / "publicacao" / "recibos" / f"{day}.json")


def key(item):
    return tuple(mesclar.limpar_texto(str(item.get(k, ""))).casefold()
                 for k in ("n", "o"))


def validate_approval(approval, package, day, now):
    if not isinstance(approval, dict) or set(approval) != FIELDS:
        raise GateError("Manifesto editorial inválido: campos divergentes.")
    if (approval["edicao"] != day or approval["status"] != "aprovado"
            or approval["aprovado_por"] != OWNER or approval["arquivo"] != package.name):
        raise GateError("Manifesto não corresponde à edição, arquivo ou responsável.")
    if not isinstance(approval["sha256"], str) or not HASH.fullmatch(approval["sha256"]):
        raise GateError("SHA-256 inválido.")
    try:
        approved = dt.datetime.fromisoformat(approval["aprovado_em"])
        if approved.tzinfo is None or approved > now:
            raise ValueError("data sem fuso ou futura")
    except (TypeError, ValueError) as exc:
        raise GateError("Data de aprovação inválida ou futura.") from exc


def prepare(root, now, simulate=False):
    """Processa somente a edição deste domingo, a partir de 08:00 BRT."""
    now = now.astimezone(BRT)
    day = now.date().isoformat()
    package, approval_path, receipt = date_paths(root, day)
    if now.weekday() != 6 or now.hour < 8:
        print("Janela fechada: somente domingo a partir das 08h de Brasília.")
        return "fora-da-janela"

    if not approval_path.is_file():
        if package.exists() or receipt.exists():
            raise GateError("Pacote/recibo sem manifesto de aprovação desta edição.")
        print("Nenhuma edição aprovada para hoje. Nada a publicar.")
        return "sem-aprovacao"

    approval = read(approval_path)
    validate_approval(approval, package, day, now)
    if receipt.exists():
        result = read(receipt)
        if (not isinstance(result, dict) or result.get("edicao") != day
                or result.get("sha256") != approval["sha256"] or package.exists()
                or read(root / "data.json").get("data_checagem") != day):
            raise GateError("Recibo inconsistente; não reprocessar automaticamente.")
        print("Edição já processada; nenhuma nova publicação.")
        return "ja-processado"

    if not package.is_file() or digest(package) != approval["sha256"]:
        raise GateError("Pacote ausente ou modificado depois da aprovação.")
    base = read(root / "data.json")
    if base.get("data_checagem") == day:
        raise GateError("A edição já consta no catálogo sem recibo; conferir manualmente.")

    raw = read(package)
    items = raw.get("lancamentos") if isinstance(raw, dict) else raw
    if not isinstance(items, list) or any(not isinstance(x, dict) or x.get("_exemplo") for x in items):
        raise GateError("Lista de lançamentos inválida ou contendo exemplos.")
    existing = {key(x) for x in base.get("lancamentos", [])}
    historic = read(root / "arquivo_historico.json")
    existing.update(key(x) for x in historic)
    seen = set()
    cutoff = now.date() - dt.timedelta(days=int(base.get("janela_dias") or 21))
    for item in items:
        k = key(item)
        if k in existing or k in seen:
            raise GateError(f"Lançamento duplicado: {item.get('n')}")
        seen.add(k)
        date = mesclar.data_valida(item.get("d"))
        if date is None or date < cutoff or date > now.date():
            raise GateError(f"Data fora da janela ativa: {item.get('n')}")

    cmd = [sys.executable, str(root / "mesclar.py"), str(package), "--hoje", day]
    subprocess.run(cmd + ["--simular"], cwd=root, check=True)
    if simulate:
        print("Simulação aprovada. Nenhum arquivo foi alterado.")
        return "simulado"

    # Todas as escritas ficam no checkout efêmero do Actions até o commit/push.
    subprocess.run(cmd, cwd=root, check=True)
    data = read(root / "data.json")
    if data.get("data_checagem") != day or not seen.issubset({key(x) for x in data["lancamentos"]}):
        raise GateError("Resultado do mesclar.py não corresponde à edição aprovada.")
    # A cópia embutida é o fallback do portal, deve refletir os mesmos dados.
    html = (root / "index.html").read_text(encoding="utf-8")
    matches = mesclar.RE_COPIA.findall(html)
    if len(matches) != 1 or json.loads(matches[0][1]) != data:
        raise GateError("Cópia embutida do portal divergente.")
    receipt.parent.mkdir(parents=True, exist_ok=True)
    receipt.write_text(json.dumps({
        "edicao": day, "sha256": approval["sha256"],
        "aprovado_por": OWNER, "aprovado_em": approval["aprovado_em"],
        "processado_em": now.isoformat(), "quantidade": len(items),
        "lancamentos": [{"n": x["n"], "o": x["o"], "d": x["d"]} for x in items]
    }, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    package.unlink()
    print(f"Edição {day} processada: {len(items)} lançamentos.")
    return "processado"


def verify_public(root, now, attempts=12, delay=15):
    """Confirma data.json e fallback do HTML, inclusive após retries sem novo commit."""
    now = now.astimezone(BRT)
    day = now.date().isoformat()
    _, _, receipt = date_paths(root, day)
    if now.weekday() != 6 or now.hour < 8 or not receipt.exists():
        print("Sem publicação desta edição para conferir.")
        return
    expected = read(root / "data.json")
    if expected.get("data_checagem") != day:
        raise GateError("Data local divergente do recibo.")
    for attempt in range(1, attempts + 1):
        try:
            cache = f"?radar_verificacao={time.time_ns()}"
            def fetch(path):
                req = urllib.request.Request(PORTAL + path + cache,
                    headers={"Cache-Control": "no-cache", "User-Agent": "RadarIA-Publicacao/2"})
                with urllib.request.urlopen(req, timeout=12) as response:
                    return response.read().decode("utf-8")
            online = json.loads(fetch("data.json"))
            html = fetch("")
            matches = mesclar.RE_COPIA.findall(html)
            if online == expected and len(matches) == 1 and json.loads(matches[0][1]) == expected:
                print(f"Portal público confirmado: {day}.")
                return
            print(f"Tentativa {attempt}: portal ainda divergente.")
        except (OSError, ValueError) as exc:
            print(f"Tentativa {attempt}: portal ainda indisponível ({exc}).")
        if attempt < attempts:
            time.sleep(delay)
    raise GateError("Deploy público não confirmado. Próxima execução verificará novamente; não republicar.")


def audit_monday(root, now):
    """Auditoria independente: segunda-feira, sem alterar arquivos nem publicar."""
    now = now.astimezone(BRT)
    if now.weekday() != 0:
        print("Auditoria pós-domingo: somente segunda-feira.")
        return
    sunday = now - dt.timedelta(days=1)
    day = sunday.date().isoformat()
    package, approval_path, receipt = date_paths(root, day)
    if not approval_path.exists():
        if package.exists() or receipt.exists():
            raise GateError(f"Edição {day} sem manifesto de aprovação.")
        print(f"Edição {day} não aprovada; nenhuma publicação esperada.")
        return
    approval = read(approval_path)
    validate_approval(approval, package, day, now)
    if not receipt.exists():
        raise GateError(f"Edição aprovada {day} não processada no domingo; intervenção necessária.")
    result = read(receipt)
    if result.get("edicao") != day or result.get("sha256") != approval["sha256"] or package.exists():
        raise GateError(f"Recibo da edição {day} inconsistente.")
    verify_public(root, sunday)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    mode = parser.add_mutually_exclusive_group()
    mode.add_argument("--simular", action="store_true")
    mode.add_argument("--verificar-publico", action="store_true")
    mode.add_argument("--auditar-segunda", action="store_true")
    args = parser.parse_args()
    now = dt.datetime.now(BRT)
    try:
        if args.auditar_segunda:
            audit_monday(ROOT, now)
        elif args.verificar_publico:
            verify_public(ROOT, now)
        else:
            prepare(ROOT, now, args.simular)
        return 0
    except (GateError, subprocess.CalledProcessError, OSError, ValueError) as exc:
        print(f"ERRO: {exc}", file=sys.stderr)
        return 1


if __name__ == "__main__":
    sys.exit(main())
