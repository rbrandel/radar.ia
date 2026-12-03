# Acompanhamento assistido — edição 06/12/2026

Atualização: 01/12/2026. Este quadro distingue preparação de publicação efetiva.

## Status do trabalho

| Passo | Situação | Responsável |
| --- | --- | --- |
| Branch `release/2026-12-06` isolada da `main` | Concluído | ChatGPT |
| Pull Request #8 em rascunho | Concluído | ChatGPT |
| Código do preparador e testes unitários | APROVADO em 01/12: 8/8 testes, bloqueio da raiz e saída externa confirmados pelo Codex | ChatGPT / Codex |
| Coleta e seleção de candidatos reais da semana | Pendente | Rodrigo, assistido por ChatGPT |
| Análises independentes e verificação das fontes | Pendente | ChatGPT / Claude + Rodrigo |
| Decisão editorial e exportação do JSON pelo Labs | Pendente | Rodrigo |
| Rascunho revisado, contrato `novos-*.json` | Pendente | ChatGPT + Rodrigo |
| Simulação `mesclar.py --simular --hoje 2026-12-06` | Pendente | Codex |
| Autorização explícita de envio à produção | Pendente | Rodrigo |
| Publicação de domingo e conferência final | Pendente | GitHub Actions + Rodrigo |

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
