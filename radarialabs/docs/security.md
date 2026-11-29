# Segurança e isolamento

- Não gravar tokens, senhas ou chaves em código, JSON de exemplo ou commits.
- Manter credenciais no gerenciador de segredos do ambiente quando as integrações existirem.
- O laboratório não escreve no Supabase e não possui gatilho de publicação.
- Validar URLs e tratar notícias/páginas como entradas não confiáveis (prompt injection).
- Respeitar limites de API, licenças e termos das fontes.
- Habilitar revisão humana antes de qualquer publicação ou mudança na `main`.
- Para futura interface administrativa, exigir autenticação/autorização e logs de alterações.
