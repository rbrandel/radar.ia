#!/usr/bin/env python3
"""Coleta experimental do Radar. Não altera nem publica dados de produção."""
import argparse
import datetime as dt
import hashlib
import importlib.util
import json
import os
from pathlib import Path
from urllib.parse import urlsplit, urlunsplit

ROOT = Path(__file__).resolve().parents[2]
LAB = Path(__file__).resolve().parents[1]

def original_module():
    src = ROOT / "coletar_candidatos.py"
    spec = importlib.util.spec_from_file_location("radar_coletor", src)
    mod = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(mod)
    return mod

def normalizar(itens, origem, inicio, fim):
    saida = []
    for item in itens:
        data = item.get("data")
        if isinstance(data, str):
            try: data = dt.date.fromisoformat(data)
            except ValueError: continue
        if not isinstance(data, dt.date) or not inicio <= data <= fim:
            continue
        try:
            url = urlsplit(str(item.get("url") or ""))
            if url.scheme != "https" or not url.hostname or url.username or url.password: continue
            host = url.hostname.lower() + ((":" + str(url.port)) if url.port and url.port != 443 else "")
            link = urlunsplit(("https", host, url.path.rstrip("/") or "/", url.query, ""))
        except ValueError:
            continue
        titulo = str(item.get("nome") or "").strip()[:160]
        if not titulo: continue
        descricao = " — ".join(str(item.get(k) or "").strip() for k in ("detalhe", "desc") if item.get(k))
        saida.append({
            "id": "COL-" + hashlib.sha256(link.encode()).hexdigest()[:16],
            "title": titulo,
            "category": "Open source" if origem == "github" else "Modelos",
            "summary": descricao[:600],
            "source_url": link,
            "source_type": "primary" if origem == "github" else "secondary",
            "published_on": data.isoformat(),
            "status": "collected",
            "notes": "Origem: " + origem + ". Data de registro/criação na plataforma; anúncio não confirmado."
        })
    return saida

def coletar(data_final, offline=False, modulo=None):
    mod = modulo or original_module()
    inicio = data_final - dt.timedelta(days=6)
    fontes = [
        ("openrouter", lambda: mod.coletar_openrouter(inicio, data_final)),
        ("huggingface", lambda: mod.coletar_huggingface(inicio, data_final)),
        ("github", lambda: mod.coletar_github(inicio, data_final, os.getenv("GITHUB_TOKEN"))),
    ]
    unicos, erros, contagem = {}, {}, {}
    for origem, funcao in fontes:
        if offline:
            erros[origem] = "offline"
            continue
        try:
            itens = normalizar(funcao(), origem, inicio, data_final)
            contagem[origem] = len(itens)
            for item in itens: unicos.setdefault(item["id"], item)
        except Exception as exc:
            erros[origem] = type(exc).__name__ + ": " + str(exc)[:120]
    lote = {"sample_only": False, "candidates": sorted(unicos.values(), key=lambda i: (i["published_on"], i["id"]), reverse=True)}
    relatorio = {"inicio": inicio.isoformat(), "fim": data_final.isoformat(), "fontes": contagem, "falhas": erros, "total": len(unicos)}
    return lote, relatorio

def main():
    ap = argparse.ArgumentParser(description="Gera candidatos experimentais, sem publicar")
    ap.add_argument("--date", help="Fim da janela YYYY-MM-DD, Brasília")
    ap.add_argument("--offline", action="store_true")
    ap.add_argument("--allow-empty", action="store_true")
    ap.add_argument("--output-dir", type=Path, default=LAB / "data" / "collected")
    a = ap.parse_args()
    hoje = dt.date.fromisoformat(a.date) if a.date else dt.datetime.now(dt.timezone(dt.timedelta(hours=-3))).date()
    lote, relatorio = coletar(hoje, offline=a.offline)
    print(json.dumps(relatorio, ensure_ascii=False, indent=2))
    if not lote["candidates"] and not a.allow_empty:
        raise SystemExit("Nenhum candidato: arquivo não gravado (verifique as falhas das fontes).")
    a.output_dir.mkdir(parents=True, exist_ok=True)
    destino = a.output_dir / ("candidates-" + hoje.isoformat() + ".json")
    if destino.exists():
        raise SystemExit("Arquivo existente, sem sobrescrever: " + str(destino))
    destino.write_text(json.dumps(lote, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    print("Arquivo:", destino)

if __name__ == "__main__":
    main()
