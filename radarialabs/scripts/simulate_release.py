#!/usr/bin/env python3
"""Simulacao isolada: usa arquivos da origem origin/main e NUNCA escreve no repositorio."""
import argparse
import datetime as dt
import hashlib
import json
import re
import subprocess
import sys
import tempfile
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
DRAFT = ROOT / "radarialabs/data/edicao-2026-12-06/rascunho-lancamentos-publicos.json"
MAIN_REF = "origin/main"
FILES_MAIN = ("mesclar.py", "data.json", "index.html", "arquivo_historico.json")
REQUIRED = {"d","n","o","c","p","l","s","a","t","f"}
LIMITS = {"n":120,"o":120,"s":420,"a":300,"t":440}
CATEGORIES = {"modelos","agentes","voz","video"}
PROFILES = {"dev","negocios","criativo"}
LICENSES = {"aberto","proprietario","nao-informada"}
DAY = dt.date(2026,12,6)
EXPECTED = {"ChatGPT Dots: acesso ampliado ao Plus","Meta Muse chega ao Brasil em português","Clipstral: modelo multimodal aberto da Mistral"}

def validate_draft(envelope):
    if not isinstance(envelope,dict) or envelope.get("edition") != DAY.isoformat() or \
       envelope.get("draft_only") is not True or envelope.get("editorial_texts_approved_for_simulation") is not True or envelope.get("publication_enabled") is not False or \
       envelope.get("publication_authorized") is not False:
        raise ValueError("Arquivo precisa ser rascunho sem qualquer autorização de publicação.")
    items=envelope.get("items_for_review")
    if not isinstance(items,list) or len(items)!=3:
        raise ValueError("Esperados exatamente 3 lançamentos em revisão.")
    names=[]
    for i,it in enumerate(items,1):
        if not isinstance(it,dict) or set(it)!=REQUIRED:
            raise ValueError(f"Item {i}: campos obrigatórios incorretos.")
        if any(not isinstance(it[k],str) or not it[k].strip() for k in REQUIRED-{"f"}):
            raise ValueError(f"Item {i}: dados textuais inválidos.")
        if any(len(it[k])>limit for k,limit in LIMITS.items()):
            raise ValueError(f"Item {i}: campo maior que o limite do publicador.")
        if it["c"] not in CATEGORIES or it["p"] not in PROFILES or it["l"] not in LICENSES:
            raise ValueError(f"Item {i}: categoria/perfil/licença inválidos.")
        try: published=dt.date.fromisoformat(it["d"])
        except ValueError: raise ValueError(f"Item {i}: data inválida.")
        if not dt.date(2026,11,30)<=published<=DAY:
            raise ValueError(f"Item {i}: data fora da edição.")
        src=it["f"]
        if not isinstance(src,dict) or set(src)!={"n","u"} or \
           not isinstance(src["n"],str) or not src["n"].strip() or \
           not isinstance(src["u"],str) or not re.fullmatch(r"https://[^\s<>\"']+",src["u"]):
            raise ValueError(f"Item {i}: fonte HTTPS inválida.")
        names.append(it["n"])
    if set(names)!=EXPECTED or len(set(names))!=3:
        raise ValueError("Itens não correspondem à pauta aprovada; Aure v2 excluído.")
    return items

def git_read(path):
    p=subprocess.run(["git","show",f"{MAIN_REF}:{path}"],cwd=ROOT,capture_output=True)
    if p.returncode:
        raise ValueError(f"Não consegui ler {MAIN_REF}:{path}. Atualize a referência remota origin/main sem checkout de main.")
    return p.stdout

def simulate(draft=DRAFT):
    data=json.loads(Path(draft).read_text(encoding="utf-8"))
    items=validate_draft(data)
    rev=subprocess.run(["git","rev-parse",MAIN_REF],cwd=ROOT,capture_output=True,text=True,check=True).stdout.strip()
    with tempfile.TemporaryDirectory(prefix="radar-06-12-sim-") as folder:
        tmp=Path(folder)
        hashes={}
        for filename in FILES_MAIN:
            contents=git_read(filename)
            (tmp/filename).write_bytes(contents)
            hashes[filename]=hashlib.sha256(contents).hexdigest()
        prev=json.loads((tmp/"data.json").read_text(encoding="utf-8"))
        if not isinstance(prev.get("lancamentos"),list):
            raise ValueError("main:data.json não contém lançamentos.")
        def identity(x):return (str(x.get("n","")).strip().casefold(),str(x.get("o","")).strip().casefold())
        old={identity(x) for x in prev["lancamentos"] if isinstance(x,dict)}
        dupe=[x["n"] for x in items if identity(x) in old]
        if dupe: raise ValueError("Já existe nome/organização no data.json: "+", ".join(dupe))
        payload=tmp/"novos-2026-12-06.json"
        payload.write_text(json.dumps(items,ensure_ascii=False,indent=2)+"\n",encoding="utf-8")
        hashes[payload.name]=hashlib.sha256(payload.read_bytes()).hexdigest()
        cmd=[sys.executable,str(tmp/"mesclar.py"),str(payload),"--simular","--hoje",DAY.isoformat()]
        run=subprocess.run(cmd,cwd=tmp,capture_output=True,text=True)
        for filename,before in hashes.items():
            if hashlib.sha256((tmp/filename).read_bytes()).hexdigest()!=before:
                raise RuntimeError("Arquivo alterado durante simulação: "+filename)
        if run.returncode!=0 or "[SIMULAÇÃO]" not in run.stdout:
            raise RuntimeError("mesclar.py recusou o lote:\n"+run.stdout+"\n"+run.stderr)
        print("APROVADO — simulação real isolada com --simular e --hoje 2026-12-06.")
        print("main de referência:",rev)
        print("Lançamentos novos:",len(items))
        print("Arquivo alterado: nenhum; produção e branches não foram modificadas.")
        print("--- saída original de mesclar.py ---")
        print(run.stdout.strip())
    return rev

def main():
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--draft",type=Path,default=DRAFT)
    args=parser.parse_args()
    try: simulate(args.draft)
    except (OSError,ValueError,RuntimeError,subprocess.CalledProcessError,json.JSONDecodeError) as exc:
        print("REPROVADO:",str(exc),file=sys.stderr)
        return 1
    return 0

if __name__=="__main__":
    sys.exit(main())
