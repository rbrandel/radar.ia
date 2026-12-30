# Preparação da primeira edição de 2027

- Instale Python 3.12 e Node 22. Rode `npm ci --ignore-scripts`, `npm test` e `npm run build:css`. Com Playwright para Python e Chromium disponíveis, rode também `python3 -B tests/navegador.py`. As requisições desse ensaio são interceptadas localmente.
- `npm start` serve uma cópia filtrada em localhost na porta 3000. Reinicie para atualizar os arquivos. Essa cópia usa a configuração do site, inclusive integrações reais. Não envie formulários ou votos em testes locais.
- Confira o [guia do Supabase](../supabase/GUIA-SUPABASE.md) antes de qualquer alteração no banco existente. Os SQL numerados são para banco vazio. Valide também o destinatário do Formspree configurado na página.
- Para o domingo **03/01/2027**, a coleta vai de 27/12 a 02/01. Após revisar as fontes, simule com `python3 -B mesclar.py novos-2027-01-03.json --hoje 2027-01-03 --simular`. Se usar a enquete, confira a rodada **2026-W53** no banco. Não confunda o exemplo com uma edição aprovada.
- As regras de revisão de comparações estão em [Radar IA Labs](../radarialabs/docs/workflow.md). O laboratório permanece isolado da publicação.

## Publicação e verificação

`python3 -B publicar.py` cria a pasta **nova** `_site/` por lista de inclusão. Use um checkout limpo ou mova a pasta anterior para outro local antes de repetir. O pacote exclui a aplicação financeira, Labs, scripts, SQL, lotes futuros e dados de revisão. A exclusão não apaga arquivos do Git. Se o repositório for público, separe a aplicação financeira em projeto privado e revise seu histórico e acessos. A configuração `_config.yml` fornece exclusões adicionais para a publicação legada por Jekyll.

No GitHub, confira a branch `main`, o domínio personalizado e o HTTPS. O workflow `pages.yml` valida pushes e PRs. Para publicar o pacote filtrado, selecione **Settings → Pages → Source → GitHub Actions** e defina a variável de repositório `RADAR_PAGES_ACTIONS=true`. Restrinja o ambiente `github-pages` à main. Depois, execute manualmente **Validar e publicar o Radar** e confira o resultado. A publicação fica desativada nesse workflow enquanto a variável não estiver habilitada.

Os fluxos de domingo e de cópia chamam o workflow de validação após o commit porque um push com GITHUB_TOKEN pode não disparar outra publicação. É preciso permitir ao robô gravar na main de acordo com as proteções do projeto. A conferência após deploy compara catálogo, HTML, notícias, JS e CSS no domínio com os arquivos esperados. Se falhar, confirme a versão entregue e o cache antes de tentar novamente. Para retorno, reverta a mudança por revisão no Git e republique uma versão validada.
