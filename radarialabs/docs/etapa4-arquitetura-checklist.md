# Etapa 4 — Homologação privada e painel editorial (preparação)

## Estado atual (não houve implantação)

- Código disponível em `rbrandel/radar.ia`, branch `radarialabs`, pasta `radarialabs/`.
- Nenhum domínio, site Cloudflare Pages, serviço de autenticação, banco de dados ou API foi provisionado nesta etapa.
- A branch `main` e os workflows existentes foram preservados.
- Novo painel inicial com navegação guiada e backup/restauração de dados locais.
- **Importante:** backup JSON não substitui backend de persistência com auditoria.

## Arquitetura alvo, sem executar implantação

```text
GitHub público (código de laboratório)
    branch radarialabs / pasta radarialabs/
             |
             v
Projeto de homologação separado (Cloudflare Pages ou equivalente)
             |
       camada de autenticação (Cloudflare Access)
             |
       usuário autorizado no navegador
             |
    UI do Laboratório (HTML/JS)
             |
    dados locais / exportação manual (atual)
             |
  [futuro] serviço backend autenticado
    -> banco separado / histórico imutável / backups
    -> filas de coleta e análises com cotas
    -> aprovação explícita; nunca publicar diretamente
```

## Decisão técnica de segurança

A proteção deve ocorrer **no servidor de acesso, antes de entregar o HTML e JSON ao navegador**. Um campo de senha em JavaScript, `noindex`, URL obscura ou simples restrição CORS NÃO protegem o painel.

Cloudflare Pages pode realizar deploy automático do repositório ao criar integração Git. Portanto, não criar projeto, conectar GitHub nem habilitar deploy antes de definir o controle de acesso e aceitar o risco da URL transitória. A documentação do Cloudflare informa que a opção de Access para preview deployment cobre previews; **isso não comprova por si só a proteção da URL de produção `<projeto>.pages.dev` nem de domínio personalizado**. A proteção deve cobrir explicitamente todas as URLs expostas e ser verificada anonimamente.

Para um teste realmente privado, utilizar Codex HTTP Preview autenticado **ou** um processo de hospedagem que aplique Access antes de expor o serviço. Se a plataforma não permitir implantação sem janela pública, interromper e reavaliar o provedor/fluxo em vez de publicar inadvertidamente.

## Plano de implementação futura (exige sua autorização e conta do provedor)

1. Escolher provedor, conferir custos e limites no plano real da sua conta.
2. Validar se permite proteção prévia do hostname e acesso apenas a e-mails autorizados, incluindo domínio padrão e URLs de preview.
3. Criar projeto de homologação **separado**, sem usar ou alterar o domínio `rodrigobrandelero.ia.br`.
4. Confirmar `radarialabs` como branch e `radarialabs/` como diretório de saída. Não executar código da raiz como build, salvo necessidade revisada.
5. Habilitar autenticação de acesso; negar por padrão para demais usuários.
6. Verificar com janela anônima: homepage, JS, JSON de exemplos e URLs de preview precisam retornar desafio/bloqueio sem login.
7. Verificar logado: HTML, CSS, JS e dados de exemplo devem abrir.
8. Testar backup/restore no mesmo navegador e após troca de dispositivo (usando arquivo local protegido).
9. Somente depois considerar dados editoriais reais. Não usar dados sigilosos no código/repositório público.
10. Antes de incorporar backend: aprovar modelo de usuários, tabelas, política de retenção, backups, auditoria, despesas e isolamento dos segredos.

## Critérios para liberar a Etapa 4

- [ ] Página acessível em navegador normal após autenticação.
- [ ] URL direta sem autenticação bloqueada, inclusive assets e previews.
- [ ] Permissões estritamente limitadas aos usuários definidos.
- [ ] Processo de publicação principal inalterado.
- [ ] Informações editoriais não colocadas no repositório público.
- [ ] Testes de importação, triagem, dupla análise, decisão e backup aprovados.
- [ ] Identificação clara do armazenamento local e plano para persistência real.

## Próximo marco

Backend de persistência isolado, não simples `localStorage`, com autenticação de sessão, políticas por usuário, trilha de versões, backup criptografado e API de publicação separada com duplo controle humano. Não iniciar sem aprovação sobre infraestrutura e custos.
