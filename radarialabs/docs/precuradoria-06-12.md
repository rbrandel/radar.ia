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
- A empresa indica disponibilidade para clientes DeepL Voice nos idiomas inglês, alemão, francês, espanhol, japonês e coreano na estreia; **português não integra a lista inicial**.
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
