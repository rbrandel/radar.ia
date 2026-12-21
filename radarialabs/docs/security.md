# Segurança e isolamento

- Não gravar tokens, senhas ou chaves em código, JSON de exemplo ou commits.
- Manter credenciais no gerenciador de segredos do ambiente quando as integrações existirem.
- O laboratório não escreve no Supabase e não possui gatilho de publicação.
- Validar URLs e tratar notícias/páginas como entradas não confiáveis (prompt injection).
- Respeitar limites de API, licenças e termos das fontes.
- Habilitar revisão humana antes de qualquer publicação ou mudança na `main`.
- Para futura interface administrativa, exigir autenticação/autorização e logs de alterações.

## Painel demonstrativo

O servidor de exemplo se limita ao endereço de loopback e à pasta do laboratório. O painel carrega recursos da própria origem e renderiza os textos como texto simples. Os links de exemplo são deliberadamente fictícios. As justificativas ficam no armazenamento local e devem conter somente dados de simulação.

Para coleta futura, limitar os destinos a fontes aprovadas e validar novamente cada redirecionamento. Manter os modelos sem acesso a segredos e permissões de publicação. Para decisões reais, persistir identidade, evidências, versões de contrato e eventos de auditoria no serviço editorial autenticado.
