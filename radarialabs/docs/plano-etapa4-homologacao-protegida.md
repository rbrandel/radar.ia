# Etapa 4 — Homologação protegida e painel editorial Radar IA Labs

**Início:** 06/12/2026  
**Status em 08/12:** Etapa 4.1 validada. Etapa 4.2 com 16 testes offline APROVADOS conforme resultado do editor, 11 arquivos demonstrativos revisados e bundle mínimo de 13 arquivos gerado no Codex. **Autenticação real, hospedagem privada e persistência segura NÃO implantadas; NÃO pronta para uso remoto privado ou produção.**  
**Branch dedicada:** `etapa4/homologacao-protegida`. Criada a partir da release aprovada de 06/12, sem tocar em `main`.  
**Referência concluída:** `radarialabs/docs/encerramento-etapa3-2026-12-06.md`.

## Objetivo e valor de negócio

Substituir a edição manual em arquivos e a dispersão de resultados entre IAs por um **painel editorial acessível no navegador**, com coleta/triagem, relatórios independentes ChatGPT e Claude, comparação, justificativa humana, prévia de publicação, histórico e rastreabilidade. O projeto continua **sem publicação automática** e não exige APIs pagas neste primeiro incremento.

## Limites inegociáveis

- Acesso privado antes de carregar qualquer dado editorial persistente. `noindex`, link secreto ou aviso “área restrita” NÃO substituem autenticação.
- Nenhum token de GitHub com permissão de escrita, chave secreta de Supabase, API key paga ou `service_role` no navegador/repositório.
- Nenhuma alteração na `main`, no domínio público, na rotina dominical, no banco de produção ou em serviços pagos durante a homologação sem autorização específica.
- Não considerar `localStorage` como armazenamento central, backup ou barreira de segurança. Qualquer protótipo local que o utilize deve ser identificado como **mock local**.
- Materiais externos de fonte e análises de IA são dados não confiáveis. Escape/sanitize ao renderizar; nunca executar HTML, scripts ou instruções importadas.
- Decisão humana precisa de **escopos separados**: `pauta`, `texto`, `simulacao`, `publicacao`. Aprovação de um escopo não concede o seguinte.
- Não fazer merge integral da branch `radarialabs` nem do PR #8 na `main`. Selecionar apenas arquivos e mudanças revisadas quando chegar a hora.

## O que já existe e o que falta

| Componente | Situação real |
| --- | --- |
| Importação/triagem de candidatos | Há protótipo na branch `radarialabs`, baseado em armazenamento local |
| Importação dos relatórios ChatGPT/Claude e comparação | Há protótipo na branch `radarialabs`, sem execução de APIs automaticamente |
| Escore ponderado e decisão editorial | Fórmula e estados definidos; validados na edição de 06/12 |
| Arquivos de rastreabilidade e simulação isolada | Entregues e homologados para a Etapa 3 |
| Autenticação e autorização no Labs | **Não implementadas no Labs** |
| Persistência auditável compartilhada | **Não implementada no Labs** |
| Ambiente de homologação privado acessível por URL | **Não disponibilizado** |
| Matérias completas via administração do site | Fluxo separado; dois rascunhos preparados, ainda não publicados |
| Alerta de execução dominical ausente | **Não implementado**; falha/atraso de 06/12 sem causa raiz confirmada |

A `main` já possui uma área editorial `admin.html` com login ligado a Supabase, mas antes de reutilizar qualquer mecanismo é obrigatório validar permissões reais, políticas RLS, esquema de dados e separação do ambiente de testes. Não copiar credenciais ou assumir que o painel atual dá acesso seguro ao Labs.

## Fase 4.1 — UX e laboratório local fechado (sem redes externas)

**Entregas:**
1. Inventário dos componentes existentes (`index.html`, `app.js`, `triage.js`, `review-workflow.js`, `workspace-backup.mjs`, CSS, coletores) na branch `radarialabs`.
2. Unificar em uma experiência mobile-first com seções: **Visão geral → Coleta → Triagem → Análises → Comparação → Decisão → Prévia → Histórico**.
3. Mostrar distintamente “pauta aprovada”, “texto aprovado”, “simulação aprovada”, “liberação de publicação autorizada” e “publicado”; sem inferir um status a partir de outro.
4. Identificar dados simulados e reais; exemplos nunca devem entrar no arquivo da edição.
5. Importar os quatro arquivos da edição de 06/12 no laboratório local como caso de regressão (sem dados privados). Teste de UX de triagem e comparação em desktop/celular.
6. Preservar fluxo de exportação e backup explícito dos JSONs; nenhum acesso ao GitHub de produção nessa fase.

**Condição de saída:** protótipo funcional testado localmente com os quatro candidatos e decisão correta; 0 acessos de rede ou gravações de produção; navegação por teclado; mensagens claras de erro e confirmação.

## Fase 4.2 — Autenticação e homologação REALMENTE protegida

**Pré-requisito:** aprovação explícita do desenho de autenticação e do ambiente pelo proprietário. Se for necessário criar projeto Supabase, pagar hospedagem, alterar configuração do banco ou convidar usuários, pedir autorização separada.

**Arquitetura candidata:**
- URL de homologação separada da página pública do Radar, sem exposição de dados antes do login.
- Auth seguro, lista de administradores confiáveis e autorização **validada no servidor/RLS**, não apenas ocultação de botões.
- Ambiente de teste segregado da base de produção. Chaves privadas restritas ao backend, nunca no HTML ou JS entregue ao navegador.
- Sessões expiráveis, logout, auditoria por usuário e operação, logs de falhas sem segredos.
- Esquema mínimo: `candidate`, `analysis`, `editorial_decision`, `release_draft`, `audit_event`, com vínculos por ID, versionamento e datas.
- Separação de funções: `viewer` lê; `editor` tria e revisa; `publisher` é uma capacidade distinta e DESLIGADA na homologação.
- Negar acesso anon/usuários não autorizados a todas as tabelas editoriais; revisar RLS por objeto e ação, inclusive políticas de UPDATE com USING/WITH CHECK.
- Importação validada por esquema, tamanho, duplicidade, origem e idempotência. Histórico de ações append-only.

**Condição de saída:** acesso anônimo negado no servidor, acesso autenticado não autorizado negado, editor autorizado limitado ao próprio papel; nenhuma rota capaz de publicar ou escrever na `main`.

## Fase 4.3 — Processo editorial auditável (ainda sem autopublicação)

- Formulário de decisão com justificativa, revisor, carimbo de data, versão dos textos e histórico.
- Rechecagem de fontes, identificação de alegações de fornecedor, consenso/divergência, pendências e prazos.
- Prévia com o contrato atual `d,n,o,c,p,l,s,a,t,f` e validação dos limites do `mesclar.py`.
- Exportação para arquivo privado de revisão, com `publication_enabled: false`.
- Prévia de matérias completas separada do feed de lançamentos.
- Botões de aprovação NÃO devem enviar arquivos a `main` ou acionar workflows. Integração de publicação é uma fase futura sujeita a aprovação específica.

## Fase 4.4 — Monitoramento da edição semanal (resiliência)

**Incidente de referência:** 06/12/2026 não apresentou execução do agendamento das 08h nas checagens da manhã; às 12h21 uma execução manual processou os três lançamentos e uma segunda execução manual confirmou que não havia mais arquivos pendentes.

- Criar painel de **status read-only** de GitHub Actions: run ID, evento `schedule`/`workflow_dispatch`, horário, resultado, commit e edição em `data.json`.
- Se não houver atualização após a janela esperada, sinalizar **atraso**; não tratar como publicação concluída.
- Preferência: um alerta de monitoramento, **sem** gatilho de publicação paralela e sem repetir workflow automaticamente.
- Ação de contingência: conferir execução em andamento e conteúdo pendente antes de permitir `workflow_dispatch` manual.
- Testar caso “workflow executado duas vezes”: publicação idempotente ou sem nova alteração.

## Critérios de aceite e qualidade

| Teste | Esperado |
| --- | --- |
| Usuário anônimo abre painel protegido | Nenhum dado editorial retornado; acesso negado |
| Login válido sem perfil editorial | Nenhum dado sensível; 403/RLS negado |
| Editor importa JSON inválido ou fonte sem HTTPS | Rejeitar importação com mensagem específica |
| Mesmo candidato importado duas vezes | Identificar duplicata, preservar decisões válidas |
| Claude não forneceu análise | Mostrar pendente, bloquear decisão que exija comparação |
| Aprovação apenas de pauta | Bloquear geração de pacote autorizado para produção |
| Texto aprovado mas simulação falhou | Bloquear liberação de publicação |
| Matéria completa em rascunho | Não aparecer na página de matérias públicas |
| Dois comandos de atualização da mesma edição | Não publicar itens duplicados |
| Acesso a GitHub/Supabase falha | Registrar erro, não declarar sucesso, preservar histórico |
| Tela pequena e navegação por teclado | Fluxo legível, contrastes adequados, foco visível |
| Nenhuma autorização de custo | Nenhum serviço pago ativado |

## Arquitetura de evolução técnica (proposta, não aplicada)

```text
[Coleta + fontes] → [Triagem] → [Análises ChatGPT/Claude]
       → [Comparação] → [Decisão humana por escopo]
       → [Prévia + exportação NÃO PUBLICÁVEL]
       → [Simulação isolada]
       → [AUTORIZAÇÃO HUMANA EXPLÍCITA]
       → [Publicador existente, fora do Labs, se liberado]
```

**Atenção:** desenvolver um mock local não equivale a entregar uma URL autenticada; a segunda exige backend, políticas de acesso e testes reais. O objetivo da Etapa 4 não é publicar antes de proteger.

## Primeira ordem de trabalho da branch

1. Preparar inventário dos arquivos e diferenças entre `radarialabs`, `release/2026-12-06` e a `main` já atualizada.
2. Planejar importação seletiva do protótipo, **sem merge integral** e preservando código de produção.
3. Fazer revisão de segurança do modelo de persistência/autorização atual antes de criar painel público.
4. Implementar e testar um incremento de cada vez, sem custos não autorizados.
5. Apresentar uma prévia protegida somente quando autenticação/autorização forem homologadas.

**Sem merge, deploy, mudança na main, alteração de banco, criação de credenciais, despesa ou publicação neste documento.**

## Registro da primeira entrega em 06/12

O protótipo local foi importado seletivamente da branch `radarialabs` para `etapa4/homologacao-protegida`, incluindo UI responsiva, triagem, comparação ChatGPT/Claude, backup e testes de browser/Node. A página explicita que NÃO há autenticação. Arquivos externos de demo continuam fictícios. A verificação de 13 arquivos, 3 imports JavaScript e 5 carregamentos JSON foi concluída sem erros; execução funcional ainda depende do Codex.

Roteiro e inventário: [inventario-primeiro-incremento-etapa4.md](inventario-primeiro-incremento-etapa4.md).

## Atualização de 07/12 — passagem controlada à Etapa 4.2

- O editor confirmou na conversa que o teste de interface realizado em Codex estava OK. Registrar como aceite do usuário, sem alegar inspeção independente de todos os cenários de IHC.
- Novo pacote de segurança: `scripts/build_private_preview.py`, `scripts/check_private_access.py`, `tests/test_private_preview.py`, `tests/test_private_access.py`.
- A implantação remota depende de proteção dos hostnames **antes** de qualquer exposição; não usar a pasta `radarialabs/` inteira como build output, pois contém documentos e relatórios de edição pública.
- Procedimento e critérios: [seguranca-homologacao-etapa4-2.md](seguranca-homologacao-etapa4-2.md).
- Nenhum código de publicação, hospedagem ou banco de produção foi modificado.

## Atualização 08/12 — aprovação offline e bloqueio de hospedagem

O editor relatou execução bem-sucedida dos 16 testes de `test_private_*.py`, conferência de 11 arquivos fictícios e pacote offline com 13 arquivos na cópia do Codex no commit `b5306bea...`. Registro: [resultado-homologacao-offline-2026-12-08.md](resultado-homologacao-offline-2026-12-08.md). Foi adicionado `radarialabs/.gitignore` para ignorar `__pycache__` sem remover arquivos locais. **Próximo gate: autenticação e teste anônimo de hostname real; não criar site acessível sem Access previamente configurado e autorizado.**
