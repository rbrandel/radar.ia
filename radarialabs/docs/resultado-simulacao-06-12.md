# Resultado da simulação isolada — edição Radar de IAs 06/12/2026

**Status:** APROVADO para o ensaio técnico do publicador de lançamentos curtos.  
**Origem do resultado:** saída do Codex encaminhada pelo editor, registrada em 04/12/2026.  
**Importante:** aprovação da simulação **não é autorização para publicar**.

## Referência exata da produção ensaiada

- Repositório: `rbrandel/radar.ia`
- Branch pública: `main`
- Commit da referência `origin/main`: `567631ba18c4b8047a91026a744f540eeff56207`
- Script: `mesclar.py --simular --hoje 2026-12-06`, executado com cópia temporária descartável
- Branch de preparação: `release/2026-12-06`, **sem merge**

## Saída do ensaio informada pelo Codex

```text
APROVADO — simulação real isolada com --simular e --hoje 2026-12-06.
main de referência: 567631ba18c4b8047a91026a744f540eeff56207
Lançamentos novos: 3
Arquivo alterado: nenhum; produção e branches não foram modificadas.
--- saída original de mesclar.py ---
[SIMULAÇÃO] Edição: 6 de Dezembro de 2026 (checagem em 2026-12-06)
  novos: 3 | atualizados: 0 | enviados ao arquivo: 8
  ativos no radar: 15 | arquivados no total: 35

--------------------------------------------------
MÉTRICAS PARA LEGENDA / REDES SOCIAIS:
• Lançamentos na janela de 21 dias: 15 (últimos 7 dias: 3)
• Código aberto: 2
• Organizações diferentes: 13
--------------------------------------------------
```

## Conferência cruzada no GitHub

- Conferência de comparação `main...release/2026-12-06` apontou o mesmo commit `567631ba18c4b8047a91026a744f540eeff56207` como referência `main` na data do registro.
- O ensaio confirmou as três inserções, a ausência de atualizações por identidade, oito arquivamentos e quinze itens ativos.
- O relato do Codex indica **nenhuma alteração de arquivo**, nenhum merge, deploy ou publicação.
- **Não foi informado no resultado recebido o resumo individual dos testes automatizados**; não marcar o novo conjunto de nove testes como executado sem evidência separada.
- Se a `main` avançar antes da liberação editorial, repetir a simulação com `origin/main` mais recente.

## Escopo e ressalvas

1. O ensaio verifica os **três lançamentos curtos** para o radar (`data.json`), não a publicação de matérias no editor.
2. As duas matérias (Dots+Muse e Clipstral) continuam no arquivo `radarialabs/data/edicao-2026-12-06/rascunho-materias-publicas.json`, com `status: rascunho` e sem publicação.
3. Os três lançamentos estão em `rascunho-lancamentos-publicos.json`, sob `items_for_review`. Não há arquivo `novos-2026-12-06.json` na raiz da `main`.
4. O fluxo dominical atual de `.github/workflows/github_actions_workflow.yml` processa arquivos `novos-*.json` encontrados na **raiz da branch em execução**; sem arquivo adequado na `main`, não publicará esta edição nova.
5. O fluxo das **matérias completas** é separado (admin autenticado/Supabase ou outro processo editorial compatível), não ocorre por `mesclar.py`.
6. Não fazer merge do PR #8 só para publicar: ele contém arquivos internos de laboratório; uma liberação mínima e isolada de conteúdo tem risco menor.

## Próximo bloqueio explícito de autorização

Para preparar uma operação de publicação, é necessária **nova autorização explícita do editor**, distinta da aprovação de pauta, textos e simulação. Antes de qualquer gravação em `main` ou operação em produção:

- Confirmar se o editor autoriza os três lançamentos curtos em `data.json` pelo workflow dominical existente.
- Definir separadamente se e como autoriza a publicação das duas matérias completas; podem ser mantidas como rascunhos.
- Conferir ausência de novos commits na `main` e de arquivos `novos-*.json` já pendentes.
- Não realizar merge, deploy ou publicação sem aprovação específica.

**Situação final:** etapa técnica de simulação dos lançamentos curtos aprovada; publicação não autorizada; matérias completas não homologadas para publicação.
