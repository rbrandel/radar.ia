# Radar Mundial de IA — Análise independente do Claude, edição 06/12/2026

Você é o SEGUNDO analista, independente do ChatGPT, para a edição do Radar Mundial de IA. Não consulte nenhuma análise, nota, pontuação ou decisão do ChatGPT. Faça sua própria busca e verificação nas fontes abaixo; trate alegações de fabricantes separadamente de fatos verificados. Se não tiver acesso à internet, informe incertezas e use `nao_verificado` quando apropriado. Não publique conteúdo.

## Janela de lançamento
30/11/2026 a 05/12/2026, horário de Brasília. Um anúncio anterior à janela pode receber recomendação `acompanhar`, mas NÃO deve ser apresentado como lançamento da semana.

## Itens pré-selecionados
1. ID `RADAR-20261206-DOTS` — ChatGPT Dots (expansão ao Plus anunciada em 02/12/2026; lançamento original em setembro). Fonte: https://openai.com/pt-BR/index/bringing-dots-to-more-people-in-chatgpt/
2. ID `RADAR-20261206-MUSE` — Muse (chegada anunciada no Brasil em 03/12/2026; lançamento original em setembro). Fonte: https://about.fb.com/br/news/2026/12/muse-o-agente-pessoal-de-ia-da-meta-chega-ao-brasil/
3. ID `RADAR-20261206-CLIPSTRAL` — Mistral Multimodal Embed / Clipstral (anúncio em 30/11/2026). Fonte: https://mistral.ai/news/mistral-multimodal-embed/
4. ID `RADAR-20261206-AUREV2` — DeepL Aure v2 (anúncio em 26/11/2026: FORA da janela semanal). Fonte: https://www.deepl.com/en/press-release/aure-v2

## Verificações exigidas
- Confirmar a data do **evento novo da semana**, não apenas a apresentação original do produto;
- Conferir fontes primárias; separar disponibilidade oficialmente anunciada de acesso observado em uma conta;
- Distinguir testes independentes de benchmarks internos dos fornecedores;
- Para DeepL, conferir idiomas iniciais e se português está incluído;
- Para Mistral, confirmar tamanho, modalidade e licença no repositório de pesos, sem presumir desempenho superior;
- Analisar aplicação em educação profissional, indústria e PMEs; destacar custos, limitações, privacidade e segurança;
- Não declarar vencedor entre Dots e Muse sem experimentos controlados.

## Formato de resposta
Retorne **APENAS um array JSON puro**, sem blocos de código, sem Markdown, com exatamente 4 objetos (um por ID), sem chaves extras. Cada objeto deve conter somente:
- `candidate_id`: ID exato acima
- `provider`: texto literal `"claude"`
- `summary`: texto em português explicando fato, condições, aplicações e ressalvas
- `verification`: um de `nao_verificado`, `parcial`, `verificado`
- `recommendation`: um de `acompanhar`, `testar`, `descartar`, `verificar`
- `scores`: objeto com `impacto`, `aplicabilidade`, `evidencia`, `novidade`, cada um um inteiro de 0 a 5, pontuação editorial própria (não benchmark)
- `evidence`: lista de URLs HTTPS primárias verificadas (pode ser vazia se não houver fontes verificadas)

Rubrica editorial: impacto (peso 35%), aplicabilidade (30%), evidência (25%), novidade (10%). Não copie notas de outros modelos. O JSON será importado no Radar IA Labs para comparar consensos e divergências. Não inclua decisões finais do editor ou autorizações de publicação.
