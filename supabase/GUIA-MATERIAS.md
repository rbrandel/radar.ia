# Matérias, revisão e recuperação

Para um banco existente, comece pela [auditoria somente leitura](GUIA-SUPABASE.md). Para um projeto vazio, rode `03-materias.sql` como proprietário, crie o usuário editorial no Auth e cadastre seu UUID verificado em `public.administradores(usuario)` pelo painel do banco. Permita apenas URLs de retorno necessárias para `admin.html`. O login por e-mail exige usuário já criado. Confira OTP ou link em homologação.

Na plataforma, entre em `/admin.html`, escolha **Nova matéria**, preencha título, chamada, texto, fontes e data de conferência. Clique em **Validar sem publicar** para revisar a estrutura e a prévia. A validação não salva o conteúdo, não atesta os links nem confirma a autorização de gravação. Só clique em Salvar se quiser persistir a situação selecionada.

Em homologação, teste também o ciclo editorial completo.

1. Salve uma matéria de teste como rascunho e confira que não aparece para o leitor.
2. Agende a publicação. Confira que só aparece após o horário, inclusive na API e na cópia pública.
3. Confira texto, fontes, versão e autor. Compare uma edição em duas abas para confirmar o aviso de conflito.
4. Arquive, confirme a retirada e revise o histórico. A restauração recupera o conteúdo no editor. Para persistir a nova versão é necessário salvar.
5. Execute `python3 -B exportar_materias.py --simular` em ambiente autorizado. O exportador pagina, confere o total e recusa registros incompletos, duplicados ou futuros. Uma retirada exige revisão. Para confirmar uma redução parcial, use o controle manual do workflow de cópia. Para uma retirada total deliberada, use `--permitir-vazio` localmente após conferir o destino.

## Continuidade

Se houver retirada urgente, atualize a cópia na mesma operação editorial para evitar que uma falha de rede volte a exibir conteúdo retirado. Confira a propagação e o cache. Arquivos publicados podem permanecer no histórico Git.

Para recuperar texto de uma matéria, use o histórico do editor. Se o banco falhar, restaure um backup do Supabase em homologação, confira contagens, permissões, versões e horários, e só então efetue a recuperação de produção. Se restar apenas `noticias.json`, é possível reconstruir os textos públicos manualmente. Rascunhos, votos, contas e versões anteriores exigem backup separado. Defina e teste a retenção e a restauração antes de operar em produção.
