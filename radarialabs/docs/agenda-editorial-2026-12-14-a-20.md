# Agenda editorial e técnica — Radar + Rota | 14–20/12/2026

**Proprietário editorial:** Rodrigo. **Ambiente:** branch `etapa4/homologacao-protegida`, sem permissão de publicação automática.  
**Objetivo da semana:** executar a primeira edição com **dois pareceres independentes obrigatórios e aprovação humana explícita**, enquanto se prepara a etapa técnica 4.3 do Labs.  
**Estado inicial:** edição de 13/12 publicada, 12 lançamentos novos; não foi seguido o ciclo ChatGPT × Claude, segundo o editor. O arquivo de auditoria retroativa já está preparado.

## Calendário operacional sugerido (horários Brasília)

| Dia | Janela recomendada | Foco | Entrega / evidência objetiva |
|---|---|---|---|
| **Seg 14/12** | 30–45 min | Retrospectiva da edição 13/12: carregar lote de auditoria; checar nomes, datas, fontes, licenças e duplicidades dos 12 itens, sem reeditar o portal. | Checklist com 12 IDs e pendências; registrar perguntas de verificação. |
| **Ter 15/12** | 60–90 min | Executar os mesmos 12 candidatos **independentemente** no ChatGPT e no Claude, com prompts v2. Importar os dois arrays JSON pelo Labs. | `chatgpt-13-12.json`, `claude-13-12.json`, cobertura e divergências por `candidate_id`. |
| **Qua 16/12** | 45–60 min | Avaliar divergências mais relevantes, registrar o que foi comprovado, o que segue incerto e ideias de teste. Avaliar UX com fluxo completo. | Relatório editorial pós-publicação, sem novos arquivos de publicação. |
| **Qui 17/12** | 60–90 min | Corrigir contratos/scripts no Labs, testar importação e exportação, planejar proteção Cloudflare e permissões. | Incremento de Etapa 4.3 testado no Codex; sem deploy de hospedagem. |
| **Sex 18/12** | 45–60 min | Coleta e seleção da próxima edição; fontes primárias de 13–18/12. Abrir análise independente para os selecionados. | Lote da edição de **20/12**, separado do arquivo de produção. |
| **Sáb 19/12** | 08h issue + 60–90 min de curadoria | Complementar a coleta de 19/12, concluir ambos os pareceres e decisão editorial. Gerar textos para revisão e simular **com `--hoje 2026-12-20`** em cópia isolada atualizada. | Dossiê com fontes, comparações, decisões, rascunho e resultado do simulador; solicitar liberação editorial específica. |
| **Dom 20/12** | 07h30–09h30 | **Somente se a publicação for autorizada:** disponibilizar arquivo aprovado para workflow previsto às 08h, acompanhar GitHub Actions e conferir site/histórico. | Registro de publicação ou bloqueio com motivo; não forçar atualização se um gate falhar. |

**Limite prático:** não transformar a sexta e o sábado em tarefas de redação integral desde o zero. A seleção e validação devem começar antes do lembrete automático de sábado.

## Fluxo manual obrigatório até a Etapa 4 entregar painel e backend protegido

1. **Coleta/triagem:** GitHub gera candidatos e o editor seleciona, com fontes e ID estável. O conteúdo coletado é dado não confiável.
2. **Análise ChatGPT:** recebe apenas o mesmo lote JSON + janela e regras, sem ver Claude. Saída em array JSON do contrato v2.
3. **Análise Claude:** recebe o mesmo lote, sem ver ChatGPT. Saída com IDs e rubrica idêntica.
4. **Confronto:** comparador determinístico e leitor humano verificam divergências por `candidate_id`; notas não substituem fonte.
5. **Curadoria humana:** aprovar, rejeitar ou solicitar complemento. Decisão só vale para a pauta e precisa de justificativa.
6. **Texto aprovado:** rascunhos curtos e eventuais matérias especiais revisados, com autorização de texto separada.
7. **Simulação isolada:** gerar candidato não publicável e testar `mesclar.py --simular --hoje 2026-12-20` em diretório temporário, com SHA de `origin/main` conferido; detectar duplicatas e arquivos alterados.
8. **Liberação de produção distinta:** só depois da aprovação específica criar arquivo `novos-2026-12-20.json` na raiz da `main` para o workflow existente. A autorização para teste, texto ou pauta NÃO autoriza publicação.
9. **Pós-publicação:** conferir log/commit, `data.json`, `index.html`, histórico, site, links e métricas; matérias longas seguem fluxo editorial separado.

## Arquivos do laboratório para usar imediatamente

**Auditoria da edição já publicada:**
- `radarialabs/data/edicao-2026-12-13/lote-auditoria-pos-publicacao.json` — 12 candidatos reais transcritos; não é arquivo de publicação.
- `radarialabs/prompts/chatgpt.md` — parecer independente do primeiro analista.
- `radarialabs/prompts/claude.md` — contraprova independente do segundo analista.
- `radarialabs/schemas/analysis.schema.json` — contrato JSON para ambos.
- `radarialabs/index.html` — interface de comparação em ambiente **local** ou preview autenticado de Codex.

**Como usar cada prompt:** envie ao ChatGPT/Claude, em sessões separadas, o prompt do provedor e o lote **idêntico**. Não envie o resultado de um para o outro. Peça somente o array JSON, salve fora do repositório público e importe no painel na ordem: **selecionados → ChatGPT → Claude → decisão**. Não copie qualquer resultado do Labs para `main`.

## Papéis de agentes: arquitetura em três ondas

| Papel | Fase atual: manual | Próxima fase segura | Permissão máxima |
|---|---|---|---|
| **Radar Coletor** | Issue GitHub + pesquisas em fontes oficiais; devolve candidatos | Coleta semiautomática por fontes permitidas, deduplicação e fila | Lê fontes públicas; não aprova |
| **Radar Analista ChatGPT** | Prompt v2, análise estruturada | Executor protegido com custo e cotas aprovados | Lê lote; grava somente relatório de análise no ambiente privado |
| **Radar Analista Claude** | Prompt v2 independente | Execução isolada, sem compartilhar resultado do GPT antes da conclusão | Mesmo limite do GPT |
| **Radar Confronto** | Painel local compara IDs, notas, evidências | Comparador determinístico com histórico e alerta de dados faltantes | Não publica nem decide |
| **Editor responsável** | Rodrigo valida fontes e aprova cada gate | Painel autenticado com trilha de decisões e revisões | Aprova pauta, texto e teste; publicação requer ato distinto |
| **Radar Publicador** | `mesclar.py` + workflow dominical após autorização | Integração futura com travas e monitoramento | Somente arquivo publicado autorizado; nunca como consequência da nota dos agentes |

Sem chamadas pagas automáticas no experimento desta semana.

## Critérios de aceite da nova edição

- Todos os candidatos selecionados possuem ID, link HTTPS e data do anúncio **conferida** (ou estão explicitamente em `verificar` e fora da publicação).
- **100% dos candidatos que receberem decisão editorial têm ambos os relatórios válidos**, ou uma exceção humana registrada com motivo e nova revisão. Publicação por padrão **bloqueada** sem dupla análise.
- Evidências primárias citadas e limitações reconhecidas. Alegações de fornecedor não se tornam fatos por consenso dos modelos.
- Duplicidades contra `data.json` e histórico verificadas. Não usar mera data de entrada em catálogos de API como lançamento.
- Simulação com versão atual da `main`, sem mutação; redação e permissão de publicação separadas.
- Se GitHub Actions atrasar/falhar, confirmar runs e arquivos pendentes antes de avaliar acionamento manual. Não disparar automaticamente duas vezes.

## Ajustes técnicos de Etapa 4 que faltam

- **P0** Recuperar e adaptar `assist_pipeline.py` + testes da branch histórica `radarialabs` para esta branch; comparar/validar os dois relatórios com saídas em pasta privada e `publication_enabled:false`.
- **P0** Parametrizar `prepare_release.py` e `simulate_release.py` (ainda fixos em 06/12), sem arriscar os testes de regressão já aprovados.
- **P1** Propor atualização de `rotina/PEDIDO-SABADO.md` e da Issue de sábado: exigir dois pareceres e apontar para a triagem, não um arquivo publicável imediatamente. **Não mudar `main` sem autorização.**
- **P1** Ajustar o coletor para 7 dias **inclusivos** no intervalo desejado, pois `hoje-7` até `hoje` atualmente cobre 8 datas.
- **P1** Cloudflare Access com proteção prévia das URLs, permissões específicas e testes anônimos; sem deploy enquanto Access não estiver ativo.
- **P2** Backend privado com decisões auditáveis, recuperação e papéis de leitura/edição; só depois integração de API de IA e métricas de custo.

**Se faltar tempo:** priorizar a dupla análise e o checklist editorial para 20/12. A infraestrutura não deve bloquear uma edição corretamente revisada pelo caminho manual, e o caminho manual não deve dispensar a aprovação humana.

**Sem autorização implícita para merge, deploy, custos, publicação ou mudanças em `main`.**
