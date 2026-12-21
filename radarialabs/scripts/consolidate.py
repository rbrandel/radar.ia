#!/usr/bin/env python3
"""Valida e consolida os dados do laboratório sem rede."""
import argparse
import json
from pathlib import Path

from jsonschema import Draft202012Validator, ValidationError

from validate_candidates import validate

ROOT = Path(__file__).resolve().parents[1]


def read(path):
    return json.loads((ROOT / path).read_text(encoding="utf-8"))


def check(schema, data):
    Draft202012Validator(schema, format_checker=Draft202012Validator.FORMAT_CHECKER).validate(data)


def consolidate():
    candidate_path = "data/candidates.example.json"
    batch = read(candidate_path)
    batch_schema = read("schemas/candidate-batch.schema.json")
    batch_schema["properties"]["candidates"]["items"] = read("schemas/candidate.schema.json")
    check(batch_schema, batch)
    _, errors = validate(ROOT / candidate_path)
    if errors:
        raise ValueError("\n".join(errors))

    candidates = batch["candidates"]
    ids = {candidate["id"] for candidate in candidates}
    settings = read("config/settings.example.json")
    weights = {key: item["weight"] for key, item in settings["criteria"].items()}
    analysis_schema = read("schemas/analysis.schema.json")
    score_keys = analysis_schema["items"]["properties"]["scores"]["required"]
    if set(weights) != set(score_keys) or sum(weights.values()) != 100 or any(
        type(weight) is not int or weight <= 0 for weight in weights.values()
    ):
        raise ValueError("Os pesos devem ser inteiros positivos, cobrir os critérios e somar 100.")

    analyses = read("data/analyses.example.json")
    check(analysis_schema, analyses)
    indexed = {}
    for analysis in analyses:
        key = (analysis["candidate_id"], analysis["provider"])
        if key[0] not in ids or key in indexed:
            raise ValueError(f"Análise duplicada ou com candidato desconhecido: {key}")
        indexed[key] = analysis

    decisions = read("data/decisions.example.json")
    check(read("schemas/decision.schema.json"), decisions)
    statuses = {candidate["id"]: candidate["status"] for candidate in candidates}
    for decision in sorted(decisions, key=lambda item: item["at"]):
        if decision["candidate_id"] not in ids or not decision["note"].strip():
            raise ValueError("Decisão sem candidato válido ou justificativa.")
        statuses[decision["candidate_id"]] = decision["decision"]
    if any(statuses[candidate["id"]] != candidate["status"] for candidate in candidates):
        raise ValueError("O histórico e o status dos candidatos devem concordar.")

    results = []
    for candidate in candidates:
        candidate_id = candidate["id"]
        result = dict(candidate_id=candidate_id, score=None, consensus=[], divergences=[])
        chatgpt = indexed.get((candidate_id, "chatgpt"))
        claude = indexed.get((candidate_id, "claude"))
        if chatgpt and claude:
            left = {**chatgpt["scores"], **{key: chatgpt[key] for key in ("verification", "recommendation")}}
            right = {**claude["scores"], **{key: claude[key] for key in ("verification", "recommendation")}}
            for field, value in left.items():
                group = "consensus" if value == right[field] else "divergences"
                result[group].append(dict(field=field, chatgpt=value, claude=right[field]))
            weighted_sum = sum(weights[key] * (left[key] + right[key]) for key in weights)
            result["score"] = (weighted_sum + 5) // 10
        results.append(result)

    check(read("schemas/consolidation.schema.json"), results)
    return results


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--check", action="store_true", help="verifica se a consolidação está atualizada")
    args = parser.parse_args()
    target = ROOT / "data/consolidations.example.json"
    try:
        results = consolidate()
        if args.check:
            if read("data/consolidations.example.json") != results:
                raise ValueError("Consolidação desatualizada. Execute novamente sem --check.")
        else:
            target.write_text(json.dumps(results, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    except (ValueError, OSError, ValidationError) as exc:
        parser.exit(1, f"ERRO: {exc}\n")
    print(f"OK: {len(results)} candidatos validados e consolidados.")


if __name__ == "__main__":
    main()
