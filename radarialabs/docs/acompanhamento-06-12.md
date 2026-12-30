# Acompanhamento assistido — edição 06/12/2026

**STATUS FINAL EM 06/12/2026: ETAPA 3 CONCLUÍDA.** Três lançamentos publicados e verificados; workflow manual #47666421328 e GitHub Pages #47666436608 concluídos com sucesso. Ver [encerramento-etapa3-2026-12-06.md](encerramento-etapa3-2026-12-06.md). O restante deste documento preserva o histórico de decisões e os estados anteriores.

Atualização: 01/12/2026. Este quadro distingue preparação de publicação efetiva.

## Status do trabalho

| Passo | Situação | Responsável |
| --- | --- | --- |
| Branch `release/2026-12-06` isolada da `main` | Concluído | ChatGPT |
| Pull Request #8 em rascunho | Concluído | ChatGPT |
| Código do preparador e testes unitários | APROVADO em 01/12: 8/8 testes, bloqueio da raiz e saída externa confirmados pelo Codex | ChatGPT / Codex |
| Coleta e seleção de candidatos reais da semana | Pré-seleção humana de 4 itens recebida em 04/12; lote JSON estruturado, revisão editorial final pendente | Rodrigo, assistido por ChatGPT |
| Análises independentes e verificação das fontes | Análises ChatGPT e Claude recebidas; comparações por ID e fontes rechecadas em 04/12; aprovação humana pendente | ChatGPT / Claude + Rodrigo |
| Decisão editorial e exportação do JSON pelo Labs | Pauta APROVADA por Rodrigo em 04/12; JSON de registro criado, publicação NÃO autorizada | Rodrigo |
| Rascunho revisado, contrato `novos-*.json` | Textos APROVADOS somente para simulação em 04/12; 3 itens estruturados e 2 matérias continuam rascunhos | ChatGPT + Rodrigo |
| Simulação `mesclar.py --simular --hoje 2026-12-06` | **APROVADO**, conforme saída do Codex: main SHA 567631ba, +3, 0 atualizados, 8 arquivados, 15 ativos, sem alterações | Codex |
| Autorização explícita de envio à produção | Autorizada SOMENTE preparação dos 3 lançamentos curtos na main para workflow dominical; matérias longas fora do escopo | Rodrigo |
| Publicação de domingo e conferência final | Arquivo `novos-2026-12-06.json` criado na main; aguardando workflow de 06/12 08h BRT e conferência | GitHub Actions + Rodrigo |

## Correção de segurança registrada após teste reprovado\n\nO Codex identificou que o preparador usava `Path.cwd()` como referência: executar de `radarialabs/` permitia gravar na raiz do repositório. Corrigido em `prepare_release.py` para resolver o destino absoluto e impedir **qualquer gravação dentro da árvore do repositório**, independentemente do diretório corrente, de `..` e de caminhos via link simbólico. Acrescentados quatro testes de regressão. Novo reteste informado pelo responsável em 01/12: **APROVADO**, 8/8 testes passando, saída na raiz bloqueada com código 2, saída temporária externa permitida com código 0, main intacta e sem merge/deploy/publicação.\n\n## Próximo teste, sem tocar em produção

No Codex, selecionando a branch `release/2026-12-06`, executar:

```bash
python3 -m unittest discover -s radarialabs/tests -p 'test_prepare_release.py' -v
```

Além disso, conferir que `git diff main...HEAD --name-only` mostra somente os arquivos da pasta `radarialabs`. **Não executar `prepare_release.py` com dados reais antes de haver exportação da curadoria, nem criar um arquivo `novos-2026-12-06.json` na raiz da `main`.**

## Próxima contribuição humana (não exige programação)

1. Escolher os candidatos relevantes da semana da edição, provenientes de fontes reais;
2. Conferir data de lançamento, fonte primária e condições de disponibilidade;
3. Avaliar os relatórios de ChatGPT e Claude; registrar quais entram na pauta;
4. Disponibilizar a exportação editorial aprovada. Não incluir segredos ou dados sensíveis;
5. Autorizar explicitamente a publicação **somente depois** da simulação.

O objetivo de 06/12 é migrar o **processo editorial** ao Radar existente. A nova interface pública e o painel interno autenticado são entregas distintas e não dependem do domingo.

## Regra de corte

Se até 05/12 qualquer item real estiver sem fonte primária, data verificada, decisão aprovada ou teste de simulação válido, **não publicar esse item**. Se o fluxo novo como um todo não estiver pronto, manter o rito dominical que já funciona, sem mudar o código da produção.

## Links

- Pull Request de preparação: https://github.com/rbrandel/radar.ia/pull/8
- Plano técnico: `radarialabs/docs/plano-release-2026-12-06.md`


## Atualização em 03/12/2026 — notícias e branch

- Nova pré-curadoria inclui Dots (expansão em 02/12) e Muse (notícia da disponibilização no Brasil em 03/12), ao lado de candidatos anteriores.
- **Nenhum desses itens foi aprovado ou enviado à publicação.**
- A branch `main` avançou três commits após a criação da release. Antes de qualquer simulação e publicação, reconciliar a cópia de trabalho com a `main` atual **preservando alterações locais** e confirmar ausência de conflitos.
- Próximo marco: coleta complementar até 05/12, duas análises independentes, conferência factual e decisão humana. Não há autorização para tocar na `main`.

## Atualização em 04/12/2026 — pacote de pré-curadoria criado

- Rodrigo selecionou quatro candidatos: Dots, Muse, Clipstral e Aure v2.
- Fonte primária oficial de chegada do Muse ao Brasil localizada, datada de 03/12.
- Dots: expansão em 02/12, não lançamento original em setembro.
- Clipstral: anúncio em 30/11, pesos e licença Apache 2.0 identificados em Hugging Face; benchmarks não reproduzidos.
- Aure v2: anúncio em 26/11, fora da janela de 30/11 a 05/12; português não está na lista inicial dos seis idiomas.
- Arquivos de trabalho na branch de lançamento, em `radarialabs/data/edicao-2026-12-06/`: `lote-selecionados.json`, `analise-chatgpt.json`, `pedido-claude.md`, `parecer-editorial.md`.
- Estrutura JSON do ChatGPT validada em 04/12: quatro IDs consistentes, provedor correto, notas 0–5, URLs HTTPS. **Não é execução dos testes do Codex**.
- A análise do Claude não foi gerada nem simulada. O usuário deve obter relatório genuíno e independente conforme o prompt; sem isso não há divergências entre modelos comprovadas.
- Nenhuma decisão final, fusão de branches ou publicação foi efetuada. Não criar `novos-2026-12-06.json` antes de duas análises e aprovação humana.
- A branch de release está quatro commits atrás da `main`: rebase/sincronização cuidadosa necessária antes de teste de publicação, sem descartar alterações locais.

## Atualização em 04/12 — análise cruzada recebida e consolidada

- Claude forneceu quatro análises independentes para os mesmos IDs em resposta enviada por Rodrigo.
- Arquivos adicionados exclusivamente à branch de release:
  - `radarialabs/data/edicao-2026-12-06/analise-claude.json`
  - `radarialabs/data/edicao-2026-12-06/comparacao-chatgpt-claude.json`
  - `radarialabs/data/edicao-2026-12-06/parecer-cruzado.md`
- Pontuações combinadas: Dots 85, Muse 84, Clipstral 77, Aure v2 41.
- Fonte oficial Muse Brasil 03/12 confirmada diretamente; Claude relatou que não pôde acessá-la.
- Fonte oficial DeepL Aure v2 26/11 confirmada diretamente; Claude relatou que não a encontrou. O item continua fora da janela semanal.
- Recomendação: pauta principal conjunta Dots+Muse, destaque técnico Clipstral, acompanhar Aure v2 em futura edição.
- **Ainda não há aprovação humana final, arquivo de publicação, simulação, merge ou deploy.**

## Atualização em 04/12, após decisão explícita do editor

- **Pauta autorizada, publicação NÃO autorizada:** Dots e Muse como matéria principal conjunta; Clipstral como destaque técnico; Aure v2 excluído da edição, mantido para acompanhamento.
- Registro: `radarialabs/data/edicao-2026-12-06/decisoes-editoriais-pauta.json`; os três itens aprovados são aprovação **somente de pauta**, não do conteúdo nem da publicação.
- Conteúdos para revisão (NÃO publicáveis diretamente): `rascunho-lancamentos-publicos.json` (três registros com campos de produção, sob `items_for_review`) e `rascunho-materias-publicas.json` (duas matérias com `status: rascunho` e `publicada_em: null`).
- Prévia legível: `radarialabs/data/edicao-2026-12-06/PREVIA-PARA-REVISAO.md`.
- Ações proibidas até autorização separada: criar ou enviar `novos-2026-12-06.json` na raiz, mudar `noticias.json`, operar Supabase de produção, alterar `main`, fazer merge, deploy ou executar publicação.
- Próximo passo humano: revisão e ajustes dos textos; depois simulação segura com checkout atualizado de `main`. A edição de domingo depende de liberação explícita posterior.

## Atualização 04/12 — autorização dos textos para simulação, não publicação

- Rodrigo aprovou os textos curtos e as duas matérias **apenas para avançar à simulação técnica**, sem permitir alteração na `main`, merge, deploy ou publicação.
- Aprovadores e estados registrados nos arquivos `decisoes-editoriais-pauta.json`, `rascunho-lancamentos-publicos.json` e `rascunho-materias-publicas.json` com `publication_authorized: false`.
- Pré-checagem estática da `main`: 20 lançamentos existentes, +3 novos, 0 duplicatas, 8 fora da janela de 21 dias, 15 previstos ativos; ainda NÃO é saída do Python `mesclar.py`.
- Script `radarialabs/scripts/simulate_release.py` executa o `mesclar.py` extraído de `origin/main` **somente dentro de diretório temporário** e verifica integridade de arquivos antes/depois. A única entrada válida deve ter o sinalizador `editorial_texts_approved_for_simulation: true`.
- Testes de regressão em `radarialabs/tests/test_simulate_release.py`: **9 definidos, ainda não executados**.
- Procedimento exato: `radarialabs/docs/relatorio-simulacao-06-12.md`.
- A criação do arquivo final na raiz de produção, o merge do PR, deploy, publicação e operação de Supabase continuam BLOQUEADOS até nova autorização explícita.
- Observação operacional: o simulador cobre os **3 lançamentos em data.json**, não publica nem valida uma gravação das duas matérias no Supabase.

## Atualização após ensaio aprovado — 04/12/2026

- Editor encaminhou a saída **APROVADO** do `mesclar.py` real, executado com `--simular --hoje 2026-12-06` em ambiente isolado.
- Referência `origin/main` verificada: `567631ba18c4b8047a91026a744f540eeff56207`, idêntica à `main` consultada por comparação no GitHub após o teste.
- Resultados: **3 novos**, **0 atualizados**, **8 arquivados**, **15 ativos**, **35 itens no histórico**; **2 itens de código aberto**, **13 organizações**.
- Relato de nenhum arquivo alterado e nenhuma modificação de branches, produção ou deploy.
- Relatório com saída original: `radarialabs/docs/resultado-simulacao-06-12.md`.
- A saída recebida **não informa a contagem dos testes unitários novos**; preservar a distinção.
- **NÃO autorizada a publicação**: ausência de permissão para `main`, merge, deploy, criação de arquivo de produção ou mudança no Supabase.
- O publicador dominical trata apenas lançamentos curtos. As duas matérias completas continuam em estado de rascunho.
- Próxima decisão do editor: autorizar ou não **separadamente** (a) três lançamentos curtos no workflow de domingo e (b) duas matérias longas na área editorial, após conferir o plano de liberação mínima. Não fazer merge do PR #8 completo.

## Atualização em 04/12 — arquivo agendado na main

- O editor deu autorização explícita para **preparar a publicação dos 3 lançamentos curtos na branch main**, utilizando o workflow de domingo, 06/12, 08h de Brasília.
- Confirmado que a main estava no SHA `567631ba18c4b8047a91026a744f540eeff56207`, mesmo da simulação Codex aprovada.
- Criado **somente** `novos-2026-12-06.json` na raiz da `main`, commit `1e4cce27b975fdcabb9a400c93fde9ff331fae92`; comparação antes/depois mostrou exatamente um arquivo adicionado.
- Conferência posterior: 3 notícias corretas; `data.json` ainda exibe edição de 29/11; matérias Dots + Muse e Clipstral permanecem rascunhos.
- Nenhum acionamento manual do workflow, merge do PR #8 ou publicação via Supabase.
- O arquivo já é acessível no GitHub; a **publicação no site ainda depende da execução agendada**, que pode atrasar ou falhar.
- Registrar a liberação de escopo em `radarialabs/data/edicao-2026-12-06/autorizacao-preparacao-main.json`.
- Próximo passo: após o GitHub Actions de domingo, verificar o log, a edição em `data.json`, o histórico, o site e os três lançamentos. Se a tarefa falhar, não executar manualmente sem avaliar a causa.
