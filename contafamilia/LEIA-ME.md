# Minha Conta Família

O aplicativo publicado nesta pasta é gerado a partir do código em `app/`.
Para atualizar a versão publicada, no diretório `contafamilia/app`:

1. Copie `.env.example` para `.env.local` e configure a URL e a chave publicável do Supabase.
2. Execute `npm ci` e `npm run build`.
3. Copie os arquivos gerados em `dist/` para a pasta `contafamilia/` e revise as alterações antes de publicar.

O build usa caminhos relativos, adequados a uma subpasta. O acesso aos dados
depende da autenticação e das políticas do projeto Supabase.
