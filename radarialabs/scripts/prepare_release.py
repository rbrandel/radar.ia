#!/usr/bin/env python3
"""Prepara rascunho da edição com decisões aprovadas, SEM publicar nem alterar o site."""
import argparse
import datetime as dt
import json
from pathlib import Path

FIELDS = ("d", "n", "o", "c", "p", "l", "s", "a", "t", "f")
REPOSITORY_ROOT = Path(__file__).resolve().parents[2]


def validate_output_path(destination, repository_root=REPOSITORY_ROOT):
    """Nao gerar artefatos editoriais dentro do repositorio, independente do cwd.

    resolve() cobre caminhos relativos, '..' e links simbolicos existentes.
    O destino precisa ficar FORA de toda a arvore do repositorio.
    """
    repo = Path(repository_root).resolve()
    target = Path(destination).resolve()
    if target == repo or target.is_relative_to(repo):
        raise ValueError("Destino dentro do repositorio proibido. Use uma pasta privada externa (ex.: /tmp/radar-rascunhos).")
    return target

RELEASE_DAY = "2026-12-06"
SOURCE_DATE_NOTE = ("A data de registro do coletor nao e necessariamente a data "
                    "do anuncio: verificar a fonte oficial.")

def prepare(exported):
    if not isinstance(exported, dict) or exported.get("publication_enabled") is not False:
        raise ValueError("Importe apenas exportacao editorial sem publicacao habilitada.")
    candidates, analyses, decisions = (exported.get(k) for k in ("candidates","analyses","decisions"))
    if not isinstance(candidates,list) or not isinstance(analyses,list) or not isinstance(decisions,list):
        raise ValueError("Esperados candidates, analyses e decisions.")
    mapping = {}
    for item in candidates:
        if not isinstance(item,dict) or not isinstance(item.get("id"),str) or item["id"] in mapping:
            raise ValueError("Candidatos invalidos ou duplicados.")
        mapping[item["id"]] = item
    if len(mapping) > 500 or len(decisions) > 2000:
        raise ValueError("Quantidade de registros acima do limite.")
    # A ultima decisao por item prevalece; exige data ISO e justificativa.
    latest = {}
    for dec in decisions:
        if not isinstance(dec,dict) or dec.get("candidate_id") not in mapping or dec.get("decision") not in ("approved","under_review","rejected"):
            raise ValueError("Decisao invalida ou com candidato desconhecido.")
        if not isinstance(dec.get("note"),str) or not dec["note"].strip():
            raise ValueError("Decisao sem justificativa.")
        at = dec.get("at")
        if not isinstance(at,str):
            raise ValueError("Decisao sem data.")
        try:
            stamp = dt.datetime.fromisoformat(at.replace("Z","+00:00"))
            if stamp.tzinfo is None:
                raise ValueError()
        except ValueError:
            raise ValueError("Data de decisao invalida.")
        pair = (stamp, dec)
        if dec["candidate_id"] not in latest or stamp >= latest[dec["candidate_id"]][0]:
            latest[dec["candidate_id"]] = pair
    evaluated = {(a.get("candidate_id"),a.get("provider")) for a in analyses if isinstance(a,dict)}
    draft, omitted = [], []
    for cid, c in mapping.items():
        dec = latest.get(cid)
        if not dec or dec[1]["decision"] != "approved":
            omitted.append(cid); continue
        if not all((cid,provider) in evaluated for provider in ("chatgpt","claude")):
            raise ValueError("Candidato aprovado sem as duas analises: "+cid)
        link=c.get("source_url")
        if not isinstance(link,str) or not link.startswith("https://"):
            raise ValueError("Candidato sem URL HTTPS: "+cid)
        # Valores obrigatorios nao podem ser inferidos: precisam de confirmacao editorial.
        draft.append({
            "_candidate_id":cid,
            "_review_required":True,
            "_note":SOURCE_DATE_NOTE,
            "d":None,
            "n":str(c.get("title") or "").strip()[:120],
            "o":None,
            "c":None,
            "p":None,
            "l":"nao-informada",
            "s":str(c.get("summary") or "").strip()[:420] or None,
            "a":None,
            "t":None,
            "f":{"n":None,"u":link}
        })
    return {"release_date":RELEASE_DAY,"publication_enabled":False,"review_required":True,
            "approved_drafts":draft,"not_approved":omitted,
            "notes":["Rascunho NAO publicavel. Campos nulos exigem revisao humana.",
                     "Nao copiar este arquivo para a raiz do repositorio.",
                     "Confirmar data do anuncio, fonte primaria, categoria, perfil e licenca.",
                     "Revisar resumos e alegacoes, sem inferir pelos scores das IAs."]}

def main():
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--export",required=True,type=Path,help="JSON de curadoria exportado no Labs")
    parser.add_argument("--out",required=True,type=Path,help="Destino do rascunho, fora da raiz de publicacao")
    args=parser.parse_args()
    try:
        validated_out = validate_output_path(args.out)
    except ValueError as exc:
        parser.error(str(exc))
    if validated_out.exists():
        parser.error("Destino ja existe; nenhum arquivo sera sobrescrito.")
    try:
        src=json.loads(args.export.read_text(encoding="utf-8"))
        result=prepare(src)
        validated_out.parent.mkdir(parents=True,exist_ok=True)
        with validated_out.open("x",encoding="utf-8") as file:
            json.dump(result,file,ensure_ascii=False,indent=2)
            file.write("\n")
    except (OSError,ValueError,json.JSONDecodeError) as exc:
        parser.exit(1,"ERRO: "+str(exc)+"\n")
    print("Rascunhos aprovados:",len(result["approved_drafts"]))
    print("Nao aprovados:",len(result["not_approved"]))
    print("Saida:",validated_out)

if __name__=="__main__":
    main()
