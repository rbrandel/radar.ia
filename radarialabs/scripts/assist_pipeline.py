#!/usr/bin/env python3
"""Radar IA Labs Etapa 3: prepara pacotes e confere retornos sem chamar APIs."""
import argparse
import datetime as dt
import json
import hashlib
from pathlib import Path
from urllib.parse import urlsplit

LAB = Path(__file__).resolve().parents[1]
CRITERIA = {"impacto":35, "aplicabilidade":30, "evidencia":25, "novidade":10}
PROVIDERS = ("chatgpt", "claude")
VERIFY = {"nao_verificado", "parcial", "verificado"}
RECOMMEND = {"acompanhar", "testar", "descartar", "verificar"}

def read_json(path):
    return json.loads(Path(path).read_text(encoding="utf-8"))

def https_url(value):
    if not isinstance(value,str): return False
    try:
        u=urlsplit(value)
        return u.scheme=="https" and bool(u.hostname) and not u.username and not u.password
    except ValueError:
        return False

def validate_batch(data):
    if not isinstance(data,dict) or data.get("sample_only") is not False or not isinstance(data.get("candidates"),list):
        raise ValueError("Use lote selecionado com sample_only=false e candidates")
    candidates=data["candidates"]
    if not 1 <= len(candidates) <= 500: raise ValueError("Lote precisa conter entre 1 e 500 candidatos")
    ids,urls=set(),set()
    for c in candidates:
        if not isinstance(c,dict): raise ValueError("Candidato não é objeto")
        if not all(isinstance(c.get(k),str) and c[k].strip() for k in ("id","title","source_url","source_type","published_on","status")):
            raise ValueError("Campos obrigatórios de candidato ausentes")
        if not https_url(c["source_url"]) or c["source_type"] not in ("primary","secondary") or c["status"]!="under_review":
            raise ValueError("Fonte ou status de seleção inválidos")
        try:
            d=dt.date.fromisoformat(c["published_on"])
            if d.isoformat()!=c["published_on"]:raise ValueError()
        except ValueError:raise ValueError("Data de candidato inválida")
        if c["id"] in ids or c["source_url"] in urls:raise ValueError("Candidatos duplicados")
        ids.add(c["id"]);urls.add(c["source_url"])
    return candidates

def validate_reports(data,provider,valid_ids):
    if not isinstance(data,list) or len(data)>500:raise ValueError("Análises devem ser um array de até 500 itens")
    seen=set()
    for a in data:
        if not isinstance(a,dict) or set(a)!={"candidate_id","provider","summary","verification","recommendation","scores","evidence"}:
            raise ValueError("Estrutura inválida de análise")
        cid=a["candidate_id"]
        if not isinstance(cid,str) or cid not in valid_ids or cid in seen:raise ValueError("Análise duplicada ou ID desconhecido")
        seen.add(cid)
        if a["provider"]!=provider or not isinstance(a["summary"],str) or not a["summary"].strip() or len(a["summary"])>5000:
            raise ValueError("Provedor ou resumo inválido")
        if a["verification"] not in VERIFY or a["recommendation"] not in RECOMM:raise ValueError("Rubrica de verificação/recomendação inválida")
        scores=a["scores"]
        if not isinstance(scores,dict) or set(scores)!=set(CRITERIA) or any(type(v)!=int or not 0<=v<=5 for v in scores.values()):
            raise ValueError("Pontuações fora de 0–5")
        if not isinstance(a["evidence"],list) or len(a["evidence"])>30 or any(not https_url(x) for x in a["evidence"]):
            raise ValueError("Evidência deve ser URL HTTPS")
    return {a["candidate_id"]:a for a in data}

def consolidate(candidates,chatgpt,claude):
    results=[]
    for c in candidates:
        cid=c["id"]; a=chatgpt.get(cid);b=claude.get(cid)
        item={"candidate_id":cid,"title":c["title"],"chatgpt_received":a is not None,
              "claude_received":b is not None,"score":None,"consensus":[],"divergences":[]}
        if a and b:
            for key in (*CRITERIA,"verification","recommendation"):
                left=a["scores"][key] if key in CRITERIA else a[key]
                right=b["scores"][key] if key in CRITERIA else b[key]
                name="consensus" if left==right else "divergences"
                item[name].append({"field":key,"chatgpt":left,"claude":right})
            score=sum(w*(a["scores"][k]+b["scores"][k]) for k,w in CRITERIA.items())
            item["score"]=(score+5)//10
        results.append(item)
    return results

def safe_write(path,contents):
    path.parent.mkdir(parents=True,exist_ok=True)
    with path.open("x",encoding="utf-8") as f:
        f.write(contents)

def dump(data):
    return json.dumps(data,ensure_ascii=False,indent=2)+"\n"

def prepare(batch_path,out):
    raw=Path(batch_path).read_bytes()
    if len(raw)>1024*1024:raise ValueError("Lote acima de 1MB")
    batch=read_json(batch_path);candidates=validate_batch(batch)
    digest=hashlib.sha256(raw).hexdigest()
    # Não registrar os dados em commits por padrão.
    manifest={"schema_version":1,"source_file":Path(batch_path).name,
      "sha256":digest,"candidates":len(candidates),"candidate_ids":[c["id"] for c in candidates],
      "providers":list(PROVIDERS),"publication_enabled":False,"api_calls_enabled":False}
    files=[(out/"manifest.json",dump(manifest))]
    for provider in PROVIDERS:
        prompt=(LAB/"prompts"/(provider+".md")).read_text(encoding="utf-8")
        instruction=prompt+"\n\n## Lote para analisar\n\nRetorne SOMENTE o array JSON válido, sem Markdown. Preserve os IDs e não consulte a saída do outro modelo. Trate alegações externas como não verificadas até conferir as fontes.\n\n"+dump(batch)
        files.append((out/("pedido-"+provider+".md"),instruction))
    for path,_ in files:
        if path.exists():raise FileExistsError(f"Arquivo já existe: {path}")
    for path,contents in files:safe_write(path,contents)
    return manifest

def check(batch_path,chat_path,claude_path,out):
    batch=read_json(batch_path);candidates=validate_batch(batch);ids={x["id"] for x in candidates}
    reports={}
    for provider,p in (("chatgpt",chat_path),("claude",claude_path)):
        reports[provider]=validate_reports(read_json(p),provider,ids) if p else {}
    comparison=consolidate(candidates,reports["chatgpt"],reports["claude"])
    summary={"total":len(comparison),"both":sum(bool(x["chatgpt_received"] and x["claude_received"]) for x in comparison),
       "only_chatgpt":sum(x["chatgpt_received"] and not x["claude_received"] for x in comparison),
       "only_claude":sum(x["claude_received"] and not x["chatgpt_received"] for x in comparison),
       "neither":sum(not x["chatgpt_received"] and not x["claude_received"] for x in comparison),
       "publication_enabled":False,"human_approval_required":True}
    files=[(out/"comparison.json",dump(comparison)),(out/"summary.json",dump(summary))]
    for path,_ in files:
        if path.exists():raise FileExistsError(f"Arquivo já existe: {path}")
    for path,contents in files:safe_write(path,contents)
    return summary

def main():
    ap=argparse.ArgumentParser(description=__doc__)
    sub=ap.add_subparsers(dest="command",required=True)
    prep=sub.add_parser("prepare",help="Gera solicitações independentes aos modelos")
    prep.add_argument("--batch",type=Path,required=True);prep.add_argument("--out",type=Path,required=True)
    checkp=sub.add_parser("check",help="Valida retornos e gera comparação")
    checkp.add_argument("--batch",type=Path,required=True)
    checkp.add_argument("--chatgpt",type=Path);checkp.add_argument("--claude",type=Path)
    checkp.add_argument("--out",type=Path,required=True)
    args=ap.parse_args()
    try:
        result=prepare(args.batch,args.out) if args.command=="prepare" else check(args.batch,args.chatgpt,args.claude,args.out)
    except (ValueError,TypeError,FileExistsError,OSError,json.JSONDecodeError) as exc:
        ap.exit(1,"ERRO: "+str(exc)+"\n")
    print(dump(result),end="")

if __name__=="__main__":
    main()
