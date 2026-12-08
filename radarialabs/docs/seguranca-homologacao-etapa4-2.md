# Radar IA Labs — Etapa 4.2: implantação protegida (plano e controles)

**Registro:** 07/12/2026  
**Situação:** Etapa 4.1 aceita pelo editor (teste de interface confirmado em conversa); etapa 4.2 iniciada somente no código e na documentação. **NENHUM deploy, autenticação externa ou banco foi ativado.**  
**Branch:** `etapa4/homologacao-protegida`, sem merge na `main`.

## Decisão técnica provisória

Para um primeiro acesso remoto privado à interface, **Cloudflare Access + hospedagem estática isolada** é uma opção a avaliar. **Não foi selecionada nem contratada uma conta.** Na primeira entrega remota só são permitidas informações fictícias, sem dados editoriais reais. O uso de um HTTP Preview autenticado pelo Codex continua sendo a alternativa de risco menor enquanto a hospedagem não tiver política de acesso comprovada.

### Risco de exposição: regra imprescindível

A documentação oficial de **Cloudflare Pages** explica que a opção `Enable access policy` dos *preview deployments* **não cobre automaticamente** o endereço de produção `<projeto>.pages.dev` nem domínios personalizados. Consulte:
- https://developers.cloudflare.com/pages/configuration/preview-deployments/
- https://developers.cloudflare.com/pages/platform/known-issues/
- https://developers.cloudflare.com/cloudflare-one/access-controls/applications/http-apps/self-hosted-public-app/
- https://developers.cloudflare.com/pages/configuration/headers/

Logo, uma configuração só poderá ser liberada quando houver **proteção validada em todos os hostnames, inclusive URLs de previews, assets e endereços alternativos**. Não presumir que `noindex`, headers CSP, uma URL obscura ou um formulário de senha no JavaScript autenticam alguém.

## Incremento técnico concluído na branch

- `scripts/build_private_preview.py`: gerador **offline** de artefato estático por lista explícita. Copia **11 arquivos** HTML/JS/CSS/JSON de demonstração e gera `_headers` e `robots.txt`, totalizando **13 arquivos**. A saída deve ficar fora do repositório; diretório existente é rejeitado; arquivo adicional/alterado é rejeitado; presença de tokens conhecidos, `sample_only:false` ou `publication_enabled:true` nos fixtures bloqueia o processo.
- `tests/test_private_preview.py`: **9 testes definidos**, ainda sem execução Codex.
- `scripts/check_private_access.py`: inspeção futura, **somente GET sem cookies/tokens**, para confirmar que acesso anônimo não recebe HTML, JS, CSS ou JSON da homologação; exige URL HTTPS e hostname de login informado explicitamente.
- `tests/test_private_access.py`: **7 testes offline definidos**, ainda sem execução Codex.
- Nenhuma alteração foi feita no publicador dominical, no repositório de produção, no GitHub Pages existente ou no Supabase.

**Aviso:** `_headers` impõe defesa no navegador e `robots.txt` solicita não indexação; **não substituem Cloudflare Access nem autorização de servidor**. O artefato demonstrativo não é adequado para hospedar dados privados.

## Revisão da arquitetura

```text
          Usuário autenticado (editor autorizado)
                            |
                     HTTPS + Access
                       [BLOQUEIO]
                            |
          Artefato estático mínimo (13 arquivos)
              somente fixtures DEMONSTRATIVOS
                            |
             Navegador (dados locais temporários)
                            |
               Exportação manual sem publicar

    [FUTURO: serviço de persistência isolado]
      Auth da sessão + controle servidor/RLS
      ├─ candidato e fonte
      ├─ análise independente ChatGPT / Claude
      ├─ decisão humana por escopo e versão
      └─ eventos auditáveis e recuperação
```

A `main` e o site `rodrigobrandelero.ia.br` não fazem parte dessa arquitetura de homologação.

## Como validar o código agora, SEM hospedagem

Trabalhar exclusivamente na branch `etapa4/homologacao-protegida` e preservar alterações locais.

```bash
git status --short
python3 -m unittest discover -s radarialabs/tests -p 'test_private_*.py' -v
python3 radarialabs/scripts/build_private_preview.py --check-only
python3 radarialabs/scripts/build_private_preview.py --out /tmp/radar-labs-preview-2026-12-07
find /tmp/radar-labs-preview-2026-12-07 -type f | sort
git status --short
```

Se a saída `/tmp/radar-labs-preview-2026-12-07` já existir, escolher um novo nome. **O script não sobrescreve destinos.** O comando `find` deve mostrar **somente** os 13 arquivos permitidos e nunca `data/edicao-2026-12-06`, `docs`, `scripts`, `tests` ou arquivos secretos.

Esses testes foram **criados**, não executados pelo assistente no Codex nesta etapa. Registrar logs reais, contagens e qualquer falha; não confundir validação estática com execução.

## Pré-requisitos para habilitar hospedagem privada

1. Aprovação explícita do responsável sobre provedor, conta, eventuais custos, endereço de homologação e pessoas que terão acesso.
2. Escolher hospedagem separada da produção e **bloquear deploy automático de Git** na criação, para evitar exposição antes da política de acesso. Usar somente pacote filtrado, nunca raiz do repositório ou `radarialabs/` inteiro.
3. Antes de ativar um endereço acessível externamente, aplicar política Access de negação por padrão e lista explícita de usuários permitidos, com expiração de sessão. Avaliar primeiro como a plataforma trata o endereço provisório. Se não puder proteger a URL antes de disponibilizar conteúdo, não fazer deploy.
4. Cobrir hostname base, previews, assets, aliases e domínios personalizados. Desabilitar/retirar rotas alternativas não protegidas.
5. **Não** conectar GitHub com token de escrita, Supabase de produção ou API de IA. Nenhuma API paga ou integração externa no primeiro acesso.
6. Confirmar ausência de dados privados no pacote. Atualmente relatórios editoriais reais históricos existem no GitHub público; **não** tratar a proteção da hospedagem como proteção da árvore pública do Git.
7. Executar verificação anônima; depois teste de login de usuário autorizado, usuário não autorizado, logout e expiração.
8. Armazenamento local é só demonstração. O backend autenticado e auditável será outra entrega, separada e aprovada.

## Verificação anônima após provedor aprovado e implantado

```bash
python3 radarialabs/scripts/check_private_access.py \
  --base "https://ENDERECO-REAL-DA-HOMOLOGACAO/" \
  --login-host "HOST-REAL-DO-LOGIN-ACCESS"
```

O verificador considera aprovação **apenas** `401`, `403`, ou redirecionamento HTTPS para o hostname exato de login autorizado (ou `/cdn-cgi/access/` da própria origem). Para arquivos internos que **não deveriam existir** no bundle, `404` também é aceito. `200` anônimo, redirecionamento estranho, `404` em arquivos públicos obrigatórios, indisponibilidade de rede ou resultado inesperado **reprovam**.

**A aprovação anônima NÃO prova login seguro:** adicionalmente validar sessão autorizada, política de acesso, ativos alternativos, logout, expiração e cache.

## Matriz de permissão para futura persistência

| Papel | Visualizar | Triagem e importação | Registrar análise | Aprovar pauta/texto | Liberar produção |
| --- | --- | --- | --- | --- | --- |
| `viewer` | Sim | Não | Não | Não | Não |
| `editor` | Sim | Sim | Sim | Sim, com justificativa | Não |
| `publisher` (reserva futura) | Somente após autorização específica | Não automático | Não automático | Não automático | **Desativado na homologação** |

A matriz é um **requisito futuro**; não há controle de papéis no navegador hoje. O servidor/RLS deverá negar todas as ações sem identidade válida, impedir escalonamento de privilégio, controlar ownership e gerar auditoria não sobrescrevível pelo editor.

## Critérios de saída da Etapa 4.2

- [x] Os 16 testes offline passaram **conforme resultado resumido relatado pelo editor em 08/12**; logs completos não foram anexados.
- [x] O artefato de 13 arquivos foi gerado e conferido **na cópia de testes do Codex, conforme relato do editor**; validação direta do pacote neste ambiente não realizada.
- [ ] Há escolha e aprovação explícita da infraestrutura e autorização de acesso.
- [ ] Todas as rotas HTTPS remotas são bloqueadas sem autenticação, inclusive JS/JSON.
- [ ] Usuário autorizado visualiza o painel; usuário não autorizado não visualiza.
- [ ] Sessão expira e logout bloqueia novamente.
- [ ] Sem escrita em produção e sem custos não aprovados.

**Próxima entrega:** ambiente protegido de verdade e fluxo de autenticação. **Nenhum domínio ou serviço foi provisionado neste marco.**

## Resultado offline recebido em 08/12/2026

Os 16 testes privados locais passaram; o gerador conferiu 11 fixtures e criou um bundle com 13 arquivos. Isso é **homologação do empacotamento offline**, não homologação de autenticação. Os diretórios locais `__pycache__` serão ignorados pelo novo `radarialabs/.gitignore`; nenhum arquivo local foi excluído. Ver [resultado-homologacao-offline-2026-12-08.md](resultado-homologacao-offline-2026-12-08.md) para evidências e próximos gates.
