# Etapa 2 — Coleta semiautomatizada

## Objetivo
Reaproveitar o coletor existente da raiz (`coletar_candidatos.py`) para montar um lote experimental JSON sem alterar a rotina semanal do Radar.

## Comandos (na raiz do repositório)

```bash
python3 -m unittest discover -s radarialabs/tests -v
python3 radarialabs/scripts/collect_weekly.py --date 2026-11-29
python3 radarialabs/scripts/validate_candidates.py radarialabs/data/collected/candidates-2026-11-29.json
```

Teste sem rede (não publique o arquivo gerado):

```bash
python3 radarialabs/scripts/collect_weekly.py --offline --allow-empty --output-dir /tmp/radarialabs-offline
```

A janela contém sete dias calendários, incluindo o dia final. Falhas individuais são exibidas. Se nenhum candidato for encontrado, o coletor não grava o arquivo, exceto com `--allow-empty`. Arquivo existente nunca é sobrescrito.

## Cuidados editoriais
- A data do OpenRouter é a entrada no catálogo, não uma data de anúncio comprovada.
- A data do Hugging Face é a criação do item; ranking não comprova lançamento.
- O GitHub indica criação de repositório, não necessariamente novidade de produto.
- Os candidatos exigem conferência de fontes primárias antes de análise/publicação.
- O coletor grava `sample_only: false`: é dado coletado ainda **não verificado**. O esquema da demonstração com `sample_only: true` não se aplica a este lote; o validador Python existente verifica os campos básicos.
- Não substituir automaticamente `candidates.example.json`. O painel continua demonstrativo.
- Não criar `novos-AAAA-MM-DD.json` na raiz, nem acionar o workflow dominical.
- Nenhum segredo é gravado; `GITHUB_TOKEN` opcional permanece apenas em memória.
- A primeira execução online deve ser revisada manualmente; nenhuma publicação é automática.

## Próxima tarefa
Adicionar contrato formal para lote real, importação explícita no painel, fonte oficial por notícia, registro de evidências e rotina agendada que gere apenas artefato de revisão.
