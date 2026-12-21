# Homologação protegida — Radar IA Labs

## Situação
A aplicação é estática, fica em `radarialabs/` da branch `radarialabs`, e o acesso em `127.0.0.1:8766` só funciona no ambiente onde o servidor está executando. O Codex Cloud deve usar HTTP Previews se não houver hospedagem remota.

**Nenhum endereço de homologação está provisionado pelo repositório.** Não ativar hospedagem pública antes de autenticação.

## Caminho imediato (sem hospedagem)
No chat de Codex, abra **Edit Environment → HTTP Previews**, adicione **8766**, confirme **Apply** e depois **Apply to this chat**. Retorne à tarefa e utilize a aba de prévia do navegador em nuvem. Inicie o servidor no ambiente remoto:
```bash
python3 -m http.server 8766 --bind 0.0.0.0 --directory radarialabs
```
Esse comando só é indicado dentro do ambiente isolado com proxy autenticado do Codex, não em um servidor público exposto diretamente.

## Homologação persistente — opção Cloudflare Pages + Access
1. Criar **novo projeto Cloudflare Pages**, separado de qualquer Pages do Radar principal.
2. Conectar apenas o repositório `rbrandel/radar.ia`; escolher branch `radarialabs` para a implantação do projeto de homologação, sem modificar a branch principal do GitHub.
3. Configurar build output directory para `radarialabs`, sem comando de build (site estático). Conferir na interface qual é a raiz usada pela integração antes de salvar.
4. **Antes de distribuir ou utilizar a URL**: configurar uma aplicação no Cloudflare Zero Trust / Access cobrindo o hostname integral do projeto, inclusive o domínio `*.pages.dev`, e permitir somente identidades pessoais autorizadas.
5. Testar em janela anônima: usuário não autorizado deve ser bloqueado; somente login autorizado poderá acessar a aplicação.
6. Confirmar que `/`, `/app.js`, `/triage.js`, `/review-workflow.js` e arquivos JSON de demonstração retornam 200 **somente após autenticação**.
7. Nunca conectar a hospedagem ao Supabase de produção, nem publicar arquivos `novos-AAAA-MM-DD.json` no diretório raiz.
8. Ativar controle de branches/preview para impedir que branches não autorizadas sejam publicadas.

## Avisos
- O repositório GitHub já é público; Cloudflare Access protege a hospedagem, mas não torna o código-fonte nem os exemplos do GitHub privados.
- O painel armazena decisões apenas em `localStorage`, dispositivo e origem específicos; **não** é backup nem banco compartilhado.
- Não usar dados sigilosos ou credenciais em JSONs ou no frontend.
- `noindex` não substitui autenticação.
- Integração GitHub → Pages pode disparar implantação antes de a política Access estar pronta. Até validar a proteção, não enviar dados reais ou links a outras pessoas.
- Nunca mudar domínio, DNS, workflow, `main` ou publicação do Radar principal como parte desse procedimento.
