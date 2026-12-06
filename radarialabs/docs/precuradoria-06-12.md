# Pré-curadoria inicial da edição 06/12/2026 — 01/12/2026

**Status:** pesquisa exploratória, **nenhuma notícia selecionada, analisada por duas IAs ou aprovada**. Não é arquivo para publicação, não é resultado automatizado do coletor e não contém afirmação de verificação independente de benchmarks. Revisar novamente antes da edição de 06/12.

## Candidato 1 — Mistral Multimodal Embed (Clipstral)
- Anúncio primário: https://mistral.ai/news/mistral-multimodal-embed/
- Data informada pelo fornecedor: **30/11/2026**
- Categoria preliminar: modelos/open source (a categoria pública `modelos` precisa de revisão).
- A Mistral apresenta modelo multimodal de embeddings com cerca de **1,24B parâmetros** para busca, classificação e deduplicação envolvendo imagens, vídeos e textos multilíngues.
- A empresa afirma oferecer pesos e código no Hugging Face sob licença **Apache 2.0**; verificar os artefatos e licença diretamente antes de publicar.
- Relevância possível para desenvolvedores: RAG multimodal, busca em catálogos técnicos, recuperação de imagens/vídeos e aplicações internas.
- Hipóteses de aplicação: catálogos de peças, bibliotecas visuais de manutenção e acervos audiovisuais de treinamento profissional.
- **Pendências:** inspecionar repositório do modelo e condições reais, comparar resultados fora dos benchmarks do fornecedor, confirmar necessidades de processamento e custo. Números de superioridade são alegações do fabricante.

## Candidato 2 — DeepL Aure v2
- Anúncio primário: https://www.deepl.com/en/press-release/aure-v2
- Data informada pelo fornecedor: **26/11/2026**
- Categoria preliminar: voz/áudio (categoria pública `voz`).
- DeepL anunciou a atualização do modelo de tradução de voz Aure, com alegação de redução de **50% na latência mediana** em comparação com o modelo anterior; comparação oriunda de testes internos do fornecedor.
- A empresa indica disponibilidade para clientes DeepL Voice nos idiomas inglês, alemão, francês, espanhol, japonês e coreano na estreia; **português não integra a lista inicial**. O anúncio em **26/11** fica fora da janela da edição de 30/11 a 05/12.
- Relevância possível: reuniões multinacionais e suporte de atendimento em línguas suportadas.
- **Pendências:** confirmar integração, preços, termos, resultados independentes e restrições para usuários do Brasil. Não apresentar como tradução simultânea em português.

## Regra para estes itens

1. Ambos são **candidatos**, não novidades automaticamente aprovadas.
2. Rodar dois relatórios independentes com IDs próprios e mesma janela temporal, sem um modelo consultar a análise do outro.
3. Verificar se já aparecem no `data.json`/histórico publicado para evitar repetição.
4. Confirmar licença, data efetiva, fontes primárias e aplicabilidade antes da decisão humana.
5. Fazer nova coleta até **05/12**, pois anúncios de 02 a 05/12 ainda podem alterar a seleção.
6. Nenhum arquivo `novos-2026-12-06.json` deve ser gerado/colocado na raiz sem revisão e autorização.

## Próxima ação

Converter os selecionados em lote para análise, respeitando `schemas/analysis.schema.json`, somente depois da triagem. A aprovação humana final e o teste `mesclar.py --simular --hoje 2026-12-06` são obrigatórios.

## Candidato 3 — ChatGPT Dots, expansão de acesso em 02/12
- **Evento desta semana:** ampliação de acesso aos Dots, anunciada pela OpenAI em **02/12/2026**.
- Fonte primária: https://openai.com/index/bringing-dots-to-more-people-in-chatgpt/
- Lançamento inicial de Dots: **29/09/2026**, não confundir com o anúncio de expansão.
- Aplicabilidade: agente pessoal proativo, monitoramento de tarefas e integração com serviços autorizados pelo usuário. Considerar monitoramento de compromissos, organização de projetos e apoio operacional.
- Proposta editorial: comparar agentes pessoais com supervisão humana; revisão das permissões, transparência das ações e riscos de delegar tarefas.
- **Pendências:** confirmar disponibilidade por plano e região com base na documentação em 05/12; não prometer funcionalidades indisponíveis no Brasil.

## Candidato 4 — Meta Muse, disponibilização no Brasil em 03/12
- **Evento desta semana (confirmado em fonte primária em 04/12):** a Meta anunciou oficialmente a chegada do Muse ao Brasil em **03/12/2026**, em português, para maiores de 18 anos, via web, Android, iOS e WhatsApp; conectores são liberados gradualmente.
- Fonte primária do evento brasileiro em **03/12**: https://about.fb.com/br/news/2026/12/muse-o-agente-pessoal-de-ia-da-meta-chega-ao-brasil/
- Fonte primária dos parceiros brasileiros: https://about.fb.com/br/news/2026/12/muse-chega-ao-brasil-conectado-as-marcas-que-fazem-parte-do-dia-a-dia-dos-brasileiros/
- A apresentação original do produto ocorreu em **08/09/2026**, evento distinto do lançamento brasileiro.
- Fonte secundária para a novidade brasileira de 03/12: https://www.uol.com.br/tilt/noticias/redacao/2026/12/03/meta-muse-brasil.ghtm
- Aplicabilidade: execução de tarefas digitais autorizadas, calendário, comunicação, pesquisas e comparações.
- **Pendências:** teste de disponibilidade das integrações na conta do usuário; fontes oficiais confirmam o anúncio, mas não comprovam disponibilidade simultânea de cada conector.
- Proposta editorial: contraste fundamentado com Dots sobre controles de aprovação, integrações, acessibilidade e experiência para empresas pequenas.
- Experiência do projeto: os nomes criados pelo autor (RoDot e MetIDO) são exemplos pessoais, não nomes oficiais dos produtos.

## Comparação sugerida — para teste prático controlado
1. Mesma tarefa inofensiva nos dois agentes: preparar um resumo com fontes sobre um tema público e sugerir três ações, sem executar envios externos.
2. Registrar clareza do planejamento, fontes, tempo, necessidade de intervenção, transparência e controles de aprovação.
3. Não conceder acesso a e-mails, calendário privado, pagamentos ou repositório de produção no primeiro teste.
4. Diferenciar recurso documentado, recurso disponível na conta do avaliador e resultado observado.
5. Sem teste comparável ou evidência documentada, **não declarar vencedor**.

**Status dos candidatos 3 e 4 em 04/12:** fontes primárias do evento brasileiro do Muse confirmadas. Ambos continuam sem aprovação final, precisam da análise independente de Claude e da decisão humana. Os arquivos estruturados estão em `radarialabs/data/edicao-2026-12-06/` na branch de release.
