# Diagnóstico de origem — por que a edição de 13/12 não percorreu a análise cruzada

**Conferência:** 13/12/2026 (horário de Brasília)  
**Escopo:** leitura de produção, workflows GitHub e branch `etapa4/homologacao-protegida`. Nenhum arquivo da `main` foi alterado.

## Fatos comprovados

1. `main:data.json` registra **edição de 13/12/2026**, com **18 lançamentos ativos**; `arquivo_historico.json` registra **44 itens**.
2. O commit `3e3f02d5eac90bccc436ab7e898b40a6b4f5f31b` inseriu **`novos-2026-12-13.json` com 12 itens**. O commit automático posterior `cd113ad0b4a62f756caee44a3e8552ea67199dee` incorporou os itens e removeu o arquivo consumido.
3. GitHub Actions `Atualização Semanal do Radar de IA`, run **49114494086**, `workflow_dispatch`, terminou **success** em 13/12 por volta de **10h18 BRT**. GitHub Pages run **49114508873** concluiu o deploy com **success**.
4. O workflow dominical faz merge/processamento de `novos-*.json` da raiz, mas **não verifica** se há arquivo ChatGPT, arquivo Claude ou decisão humana vinculada ao lote.
5. A Issue de sábado (`.github/workflows/lembrete-sabado.yml`) usa `rotina/PEDIDO-SABADO.md`: orienta copiar pedido para **Claude**, conferir fontes e gerar **diretamente** um `novos-AAAA-MM-DD.json` para a raiz. Não há exigência de relatório ChatGPT ou reconciliação.
6. Os prompts antigos da branch `etapa4/homologacao-protegida` pediam `status_verificacao, fatos, alegacoes, ...` enquanto o painel `review-workflow.js` exige `candidate_id, provider, summary, verification, recommendation, scores, evidence`. Esse desacordo impedia importação direta da resposta dos prompts.
7. A branch experimental só tinha `schemas/candidate.schema.json`. O `schemas/analysis.schema.json` e `scripts/assist_pipeline.py` existiam em outra branch `radarialabs` mas não estavam nesta branch de Etapa 4 no início desta conferência.
8. `prepare_release.py` mantém `RELEASE_DAY = "2026-12-06"` e `simulate_release.py` aponta para o lote de 06/12 e simula essa data. **Ainda precisam ser generalizados** antes de reutilizar em edições futuras.
9. O coletor de sábado usa `inicio = hoje - timedelta(days=7)` e `fim = hoje`: **8 datas inclusivas**, apesar do título “últimos 7 dias”. Precisamos normalizar a janela editorial para evitar duplicidade nas bordas.
10. O PR #8 permanece **open / draft / não mesclado**, e a Etapa 4 tem commits exclusivos em `radarialabs/`; a `main` avançou desde a base da branch.

**Cuidado epistemológico:** isso prova que a arquitetura de produção **não exige** as análises cruzadas; não comprova que ninguém tenha feito checagem externa. O editor informou explicitamente que a edição de hoje não seguiu o fluxo ChatGPT × Claude. Não inventar logs, decisões ou verificação retroativa que não aconteceram.

## Lacuna de governança (raiz operacional)

```text
ATUAL (produção)
Issue sábado → Prompt Claude → JSON novo na main → Workflow domingo → Site
                         ↑
     Sem gate obrigatório: ChatGPT + Claude + decisão + simulação
```

A automação de publicação é tecnicamente independente da curadoria. O controle precisa mudar **primeiro no processo humano**; uma trava técnica de GitHub é mudança em produção e necessita aprovação própria.

```text
PROPOSTO (em homologação)
Coleta → Validação + deduplicação → Seleção editorial
         ↙                             ↘
    ChatGPT [JSON]                 Claude [JSON]
         ↘                             ↙
     Comparador determinístico por candidate_id
              ↓
   Editor humano: confirmar fontes e decidir
              ↓
   Texto final + aprovação separada
              ↓
   Simulação isolada contra main atual
              ↓
   AUTORIZAÇÃO HUMANA para publicação
              ↓
   JSON de produção na main + workflow existente
              ↓
   Validação de site, log, histórico e matérias em processo separado
```

## Correções iniciadas nesta branch, sem publicação

- `prompts/chatgpt.md` e `prompts/claude.md`: reescritos para **o mesmo contrato do painel**, mantendo análise independente.
- `schemas/analysis.schema.json`: restaurado com chaves estritas, notas 0–5 e URLs HTTPS.
- `data/edicao-2026-12-13/lote-auditoria-pos-publicacao.json`: 12 itens públicos transcritos da edição de hoje e classificados como **auditoria retroativa**, `publication_enabled:false`. Datas, alegações e fontes **não foram validadas novamente** nesta preparação. O arquivo **não** deve ser colocado na raiz da `main` ou processado pelo publicador.

## Backlog antes de automatizar os agentes

**P0 — próxima edição (bloqueios):**
- Adotar manualmente o duplo parecer e a decisão final, com saída de publicação só após sua aprovação.
- Alinhar o template da Issue de sábado para apontar aos dois prompts, sem produzir `novos-*.json` diretamente. **Proposta apenas; não alterar `main` sem autorização**.
- Conferir as datas efetivas e possíveis repetições, incluindo borda temporal da coleta.

**P1 — validação Labs 4.3:**
- Importar seletivamente e revisar `scripts/assist_pipeline.py` da branch `radarialabs`, suas dependências e testes, adicionando saída apenas externa/privada.
- Parametrizar `prepare_release.py` e `simulate_release.py` para data e lote de qualquer edição; não enfraquecer a validação atual.
- Registrar aprovação por **escopos separados**: pauta, texto, simulação e publicação. Arquivo `publication_enabled:false` permanece no Labs.
- Implementar indicador de versão da `main` e da edição para evitar simular contra SHA ultrapassado.

**P2 — infraestrutura Etapa 4.2 e resiliência:**
- Cloudflare Access permanece não habilitado na última inspeção autorizada; permissões da conexão insuficientes para listar Workers/Pages. A hospedagem só é permitida após proteger todos os hostnames e validar acesso anônimo negado.
- Monitorar execução sábado/domingo, atrasos do GitHub Actions e resultados do deploy. Não criar outro publicador automático.
- Persistência segura e auditoria em backend separado; `localStorage` é somente protótipo.

## Fontes do próprio repositório

- https://github.com/rbrandel/radar.ia/actions/runs/49114494086
- https://github.com/rbrandel/radar.ia/actions/runs/49114508873
- https://github.com/rbrandel/radar.ia/blob/main/rotina/PEDIDO-SABADO.md
- https://github.com/rbrandel/radar.ia/blob/main/.github/workflows/lembrete-sabado.yml
- https://github.com/rbrandel/radar.ia/blob/main/.github/workflows/github_actions_workflow.yml
- https://github.com/rbrandel/radar.ia/pull/8

**Sem alteração em `main`, sem deploy, sem custos e sem republicação durante esta análise.**
