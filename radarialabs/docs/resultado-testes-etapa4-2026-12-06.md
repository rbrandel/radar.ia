# Resultado dos testes — Etapa 4.1, 06/12/2026

**Branch:** `etapa4/homologacao-protegida`  
**Commit efetivamente testado (informado pelo editor):** `1dc9389c2f218cb833dd30d447a1c1f5236d426d`  
**Origem das evidências:** saída resumida encaminhada pelo editor nesta conversa; não equivale a logs completos executados pelo assistente.  
**Status:** os **3 comandos relatados como APROVADOS**.

## Comandos e resultado informado

| Comando | Resultado relatado |
| --- | --- |
| `node --test radarialabs/tests/review-workflow.test.mjs` | PASSOU; editor informou “1 teste aprovado” |
| `node --test radarialabs/tests/workspace-backup.test.mjs` | PASSOU; editor informou “1 teste aprovado” |
| `python3 -m unittest discover -s radarialabs/tests -v` | PASSOU; **17 testes aprovados** |

## Conferência da contagem de testes

Os arquivos reais consultados na branch em 06/12 contêm:
- `review-workflow.test.mjs`: **4 chamadas** `test(...)`, cobrindo importação, recusa de lote inseguro, vínculo de análise por ID/provedor e cálculo/comparação.
- `workspace-backup.test.mjs`: **4 chamadas** `test(...)`, cobrindo backup, proibição de publicação, validação de estados e restauração vazia.
- A suíte Python reúne **8 casos** em `test_prepare_release.py` e **9 casos** em `test_simulate_release.py`, totalizando **17**, consistente com o resumo recebido.

A expressão “1 teste aprovado” para cada comando Node **não corresponde à quantidade de casos `test()` definidos em cada arquivo**. Pode indicar uma suíte/arquivo aprovado em vez dos casos individuais. **Sem o log detalhado não afirmar 4/4 para cada arquivo**, apenas que os dois comandos passaram conforme relatado.

## Condição de aprovação da etapa

**Aprovado até aqui:** compatibilidade básica dos contratos de curadoria, bloqueios de publicação, validações, backup local, preparador de release e simulador isolado, **na extensão coberta pelos testes e resultados relatados**.

**Não validado ainda:** interface no navegador, responsividade mobile, navegação por teclado, restauração real de UI, autenticação de servidor, RLS/persistência compartilhada, HTTPS protegido e publicação. O protótipo ainda é **local e sem autenticação**, e não deve ser disponibilizado publicamente.

## Próxima validação: uso real do protótipo local com dados fictícios

1. Confirmar que o ambiente Codex usa a branch `etapa4/homologacao-protegida`, sem alterações locais não salvas.
2. Somente em ambiente local ou em **HTTP Preview comprovadamente autenticado**, iniciar `python3 -B -m http.server 8766 --bind 0.0.0.0 --directory radarialabs`.
3. Verificar `/`, `/app.js`, `/triage.js`, `/review-workflow.js`, `/workspace-backup.mjs`, `/styles.css` e `/data/*.example.json`.
4. Navegar pelo fluxo de triagem, análises, comparação e decisão com arquivos fictícios; conferir mensagens de erro, bloqueio de demos como lote real e backup/restauração.
5. Testar largura de celular, foco de teclado e leitura de botões/avisos de segurança.
6. Preservar o isolamento: **sem merge, deploy público, publicação, mudanças na `main` ou custos**.

## Registro de segurança

Os testes automatizados não substituem a revisão de autenticação. A `main`, os agendamentos de publicação e o Supabase de produção permanecem fora do escopo da homologação. Nenhuma credencial ou dado privado é necessário para o primeiro teste de interface.
