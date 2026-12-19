# Radar Mundial de IA — conferência pré-simulação de 20/12/2026

**Registro:** 19/12/2026 · **Escopo:** edição de domingo de 20/12 às 08h BRT  
**Status:** pauta dos 4 itens aprovada pelo usuário; textos aprovados **para simulação**, com ressalvas; **publicação não autorizada**.  
**Branch de laboratório:** `etapa4/homologacao-protegida`. Nenhuma edição de `main` ou deploy realizado.

## Arquivo de rascunho aprovado para simulação

`radarialabs/data/edicao-2026-12-20/rascunho-quatro-lancamentos-revisao.json`

- `selection_approved_by_editor: true`
- `editorial_texts_approved_for_simulation: true`
- `draft_only: true`
- `publication_enabled: false`
- `publication_authorized: false`

Os quatro textos seguem ressalvas verificadas: (1) Skydive atualizado com suporte a Windows em 18/12 e limites de plano/região; (2) Gemini Agent fora do Brasil no lançamento inicial; (3) Model Hardware Standard é expansão de especificação em research preview, não padrão industrial liberado; (4) conjecturas científicas não são descobertas comprovadas. As quatro notícias são da categoria `agentes`, uma escolha editorial temática.

## Pré-validação somente leitura (NÃO a simulação Python)

A avaliação replicou as regras relevantes observadas em `main:mesclar.py`: campos obrigatórios, caracteres, categorias, perfis, licenças, formato de fonte HTTPS, janela de 21 dias, duplicidade pelo nome/organização e rotatividade para o histórico.

| Métrica | Projeção sobre o catálogo de 13/12 |
| --- | ---: |
| Novos | **4** |
| Atualizados | **0** |
| Saem da janela de 21 dias | **3** |
| Ativos | **19** |
| Histórico | **47** |
| Organizações distintas (ativas) | **12** |
| Código aberto nos ativos | **3** |

Os 3 itens que devem sair da janela: `Mellum2.1 Instruct`, `Amazon Transcribe Turbo (prévia pública)` e `SWE-2.1`. Esses números ainda dependem de executar o `mesclar.py` original com o snapshot atualizado da `main`. A checagem estática retornou **0 erros**.

Arquivos verificados no início desta conferência:
- `main:data.json`: blob `087ce5509696f20163c938164dae657dfa15c696`, edição de 13/12, 18 ativos.
- `main:arquivo_historico.json`: blob `de85bf73196764fcee622abbf233eac1762af2d2`, 44 itens.
- `main:mesclar.py`: blob `417d86b93c883c30bd27e99cd41d1c40e5059054`.
- Head da `main` verificado posteriormente: `d13e565a70a0e4f6c25c1a04673e821679ab2b87`.
- Nenhum arquivo `novos-AAAA-MM-DD.json` encontrado na raiz no momento da conferência.

## Simulador genérico criado na branch experimental

Novo utilitário: `radarialabs/scripts/simulate_weekly_release.py`; ele usa **git show origin/main:** para copiar `mesclar.py`, `data.json`, `arquivo_historico.json` e `index.html` para uma pasta temporária privada. Converte **somente no temporário** os 4 textos em um arquivo `novos-2026-12-20.json`, executa o `mesclar.py` real com `--simular --hoje 2026-12-20`, verifica SHA-256 de todos os arquivos e bloqueia resultados incoerentes. A pasta é destruída ao fim.

Novo teste de regressão: `radarialabs/tests/test_simulate_weekly_release.py`, com 6 casos declarados de controles editoriais, integridade, duplicidade e janela. **Testes e simulador ainda não foram executados no Codex; o único resultado obtido por assistente nesta rodada foi a pré-validação de lógica acima.**

### Comandos seguros para executar no Codex

```bash
# Na cópia da branch etapa4/homologacao-protegida; preservar alterações locais
git status --short
git fetch origin main etapa4/homologacao-protegida
git pull --ff-only origin etapa4/homologacao-protegida
PYTHONDONTWRITEBYTECODE=1 python3 -m unittest discover -s radarialabs/tests -p 'test_simulate_weekly_release.py' -v
PYTHONDONTWRITEBYTECODE=1 python3 -B radarialabs/scripts/simulate_weekly_release.py --edition 2026-12-20 --main-ref origin/main
git status --short
```

**Condição de aceite:** 6 testes PASS, `[SIMULAÇÃO] Edição: 20 de Dezembro de 2026`, `novos: 4 | atualizados: 0 | enviados ao arquivo: 3`, `ativos no radar: 19 | arquivados no total: 47`, nenhuma mutação detectada e `publication_authorized:false`. Se a `main` mudar, métricas podem diferir; investigar divergência antes de qualquer publicação.

## Gate de publicação de domingo

Mesmo com simulação aprovada, **NÃO** gerar, criar, subir ou executar um `novos-2026-12-20.json` na raiz de `main` sem autorização adicional explícita do editor para **publicação de 20/12, com exatamente os quatro itens**. A aprovação da pauta e dos textos não basta. O workflow previsto para domingo às 08h BRT não tem esse gate embutido: colocar um arquivo `novos-*.json` na raiz seria uma alteração com efeitos de publicação.

Após futura aprovação separada, reconferir origem, SHA, duplicidades, conteúdo e horário, só então preparar arquivo publicável, validar o workflow e verificar site e GitHub Pages.

**Sem merge, publicação, deploy, serviços pagos ou alterações na `main` neste registro.**
