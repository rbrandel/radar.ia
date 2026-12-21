# Radar IA Labs — Importação e triagem (Etapa 2.1)

## Uso
1. Na raiz do repositório, rode `python3 radarialabs/scripts/collect_weekly.py` (consulta as fontes públicas; exige rede).
2. Valide o arquivo obtido: `python3 radarialabs/scripts/validate_candidates.py radarialabs/data/collected/candidates-AAAA-MM-DD.json`.
3. Abra o painel em `http://127.0.0.1:8000/` com `python3 -m http.server 8000 --bind 127.0.0.1 --directory radarialabs`.
4. Em **Importação e triagem**, escolha o JSON e clique em **Importar lote**.
5. Examine os links das fontes e escolha **Selecionar para análise**, **Manter pendente** ou **Descartar**.
6. Clique em **Exportar selecionados (JSON)**. O arquivo terá `sample_only: false` e `status: under_review`; ele é somente entrada para análise futura, **não autoriza publicação**.
7. Envie manualmente o mesmo lote exportado ao ChatGPT e Claude, mantendo as análises independentes. O painel de comparação continua sendo uma demonstração e ainda **não importa** resultados reais.

## Segurança e limitações
- Somente JSON local é aceito; máximo 1 MB e 500 candidatos por lote.
- Valida campos essenciais, datas e URLs HTTPS; duplicatas por ID e URL são ignoradas.
- A interface renderiza conteúdo de terceiros como texto simples, nunca como HTML.
- A seleção é armazenada no `localStorage` do navegador e origem usados; não existe login, sincronização ou backup automático.
- Nenhum arquivo é enviado ao GitHub, Supabase, provedores de IA ou site de produção pelo painel.
- Confirme as datas e fontes primárias: data de cadastro de modelo ou repositório não comprova lançamento.
- O formato de saída da triagem é específico para candidatos ainda não verificados, e não para o arquivo `novos-AAAA-MM-DD.json` utilizado na publicação dominical.
- Por segurança, não abra arquivos JSON com dados sigilosos ou pessoais.
- A coleta e o painel podem funcionar na mesma pasta, mas a importação sempre exige seleção consciente do arquivo.

## Próxima iteração
Incluir importação explícita de análises reais com esquemas e associação por `candidate_id`, sem uso de APIs pagas e sem publicação automática.
