# Etapa 4.1 — Inventário e primeiro incremento offline (06/12/2026)

**Estado em 07/12: o editor confirmou o teste de interface como OK; os três comandos de testes foram relatados como PASSOU no commit 1dc9389c. A Etapa 4.1 é aceita conforme evidência fornecida pelo usuário; login, hospedagem e testes de acesso ainda pendentes.**  
**Branch:** `etapa4/homologacao-protegida`  
**Origem selecionada:** arquivos reais da branch `radarialabs`, copiados individualmente. **Não houve merge** dessa branch e não houve alteração da `main`.

## Arquivos trazidos à branch de homologação

- UI: `radarialabs/index.html`, `styles.css`, `app.js`, `triage.js`, `review-workflow.js`, `workspace-backup.mjs`.
- Exemplos fictícios: `config/settings.example.json`, `data/candidates.example.json`, `data/analyses.example.json`, `data/consolidations.example.json`, `data/decisions.example.json`.
- Testes: `tests/review-workflow.test.mjs`, `tests/workspace-backup.test.mjs`.
- Preservados da fase anterior: `data/edicao-2026-12-06/`, `scripts/prepare_release.py`, `scripts/simulate_release.py` e testes correspondentes.

**Atenção:** o conjunto acima traz o protótipo, mas não implementa autenticação nem persistência remota. A interface mostra aviso explícito de que o painel não está autenticado. Mesmo que uma URL pública fosse gerada, isso **NÃO** tornaria a hospedagem segura.

## Checagem estática realizada nesta sessão

- **13 arquivos** de frontend, dados de demonstração e testes presentes na branch de homologação.
- Os **3 imports JS** exigidos pelo `app.js` estão presentes.
- As **5 dependências de dados/config JSON** carregadas pelo painel existem e são parseáveis.
- O lote de demonstração possui **6 candidatos fictícios**, com `sample_only: true`.
- Os **2 arquivos de testes Node** foram relatados como aprovados no Codex. Cada arquivo define 4 casos `test()`; o relatório curto informa “1 teste aprovado” por comando. Contagem detalhada precisa dos logs.
- Nenhum arquivo fora da pasta `radarialabs/` foi importado; nenhuma URL de hospedagem foi criada.

## Primeira validação no Codex (somente local/preview autenticado)

Selecionar a branch `etapa4/homologacao-protegida` no Codex; atualizar apenas a cópia de trabalho, preservando alterações locais, e conferir:

```bash
git status --short
node --test radarialabs/tests/review-workflow.test.mjs
node --test radarialabs/tests/workspace-backup.test.mjs
python3 -m unittest discover -s radarialabs/tests -p 'test_prepare_release.py' -v
python3 -m unittest discover -s radarialabs/tests -p 'test_simulate_release.py' -v
git status --short
```

Para visualizar o protótipo **somente se o HTTP Preview da sessão for autenticado**:

```bash
python3 -B -m http.server 8766 --bind 0.0.0.0 --directory radarialabs
```

Configure a porta `8766` em **HTTP Previews** do Codex, conforme os recursos disponíveis no seu ambiente. Endereços `127.0.0.1` funcionam apenas dentro do ambiente que hospeda o servidor. **Não expor esse servidor diretamente à internet.**

Se o ambiente não disponibilizar um proxy autenticado, faça os testes locais e **não compartilhe URL**.

## Roteiro de IHC para o primeiro teste

1. Abrir o painel de teste no celular e computador. Conferir legibilidade, foco de teclado e feedback.
2. Ver o painel inicial com conteúdo fictício e a identificação de “sem autenticação”.
3. Importar o lote `candidates.example.json` e verificar que exemplos não são aceitos como candidatos reais.
4. Testar a importação e as comparações usando somente dados públicos/não sensíveis e distinguir a aprovação de pauta de qualquer publicação.
5. Testar backup e restauração, sempre com dados fictícios, observando as mensagens de confirmação.
6. Recarregar o navegador e verificar persistência local, deixando claro que **não é sincronização entre dispositivos**.
7. Confirmar ausência de links ou ações de publicação em produção.
8. Conferir console e erros de carregamento de módulos.

## Bloqueios para avançar à hospedagem

- [x] Executar e aprovar comandos Node e Python, **conforme resultado relatado pelo editor em 06/12** (ver `resultado-testes-etapa4-2026-12-06.md`; contagem detalhada Node pendente de logs).
- [ ] Aprovar o desenho de login e autorização (ambiente privado, controle de perfis).
- [ ] Escolher hospedagem que impeça acesso ANTES da entrega do HTML/JS, inclusive assets e previews.
- [ ] Validar anonimamente: HTML, JS, CSS e JSON devem exigir login ou responder com bloqueio.
- [ ] Definir persistência privada, auditoria, backup e custos se necessários.
- [ ] Obter autorização separada antes de configurar hospedagem, domínio, banco ou qualquer credencial.

**Não fazer push/merge para main nem deploy público. Etapa 4.1 ainda está em homologação local.**

## Comprovação posterior — 06/12/2026

Os três comandos de testes informados passaram no commit `1dc9389c2f218cb833dd30d447a1c1f5236d426d`, incluindo 17 testes Python. Registro detalhado: [resultado-testes-etapa4-2026-12-06.md](resultado-testes-etapa4-2026-12-06.md). O próximo marco é homologação de IHC no navegador com dados fictícios, sem autenticação pública ou acesso à produção.

## Aceite de interface registrado em 07/12

O usuário confirmou diretamente que o teste de interface está OK e autorizou seguir para as próximas etapas. O aceite cobre a interface experimental no ambiente testado; não equivale a aprovação de autenticação, hospedagem pública, persistência ou publicação. Seguir os bloqueios descritos em [seguranca-homologacao-etapa4-2.md](seguranca-homologacao-etapa4-2.md).
