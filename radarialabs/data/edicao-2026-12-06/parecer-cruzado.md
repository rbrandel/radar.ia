# Radar de IAs — Parecer cruzado ChatGPT × Claude
**Edição-alvo:** 06/12/2026 · **Análise:** 04/12/2026
**Situação:** segunda análise fornecida pelo editor; comparações calculadas e registradas; **decisão humana e publicação pendentes**.

## Fontes dos dados
- `lote-selecionados.json`: 4 candidatos pré-selecionados pelo editor.
- `analise-chatgpt.json`: análise independente do ChatGPT.
- `analise-claude.json`: resultado original do Claude, entregue pelo editor em 04/12; preserva os campos e notas como recebidos, inclusive verificações não concluídas pelo Claude.
- `comparacao-chatgpt-claude.json`: comparação por ID e critérios, sem decisão humana.

**Regra:** `pontuação individual = (impacto×35 + aplicabilidade×30 + evidência×25 + novidade×10)/5`; combinada = média das duas, arredondada conforme a UI. As notas são critérios de curadoria, não métricas de performance técnica.

| Item | ChatGPT | Claude | Combinada | Consensos nos critérios | Divergências |
|---|---:|---:|---:|---|---|
| Dots | 93 | 76 | **85** | evidência, recomendação de testar | impacto, aplicabilidade, novidade, status de verificação |
| Muse | 95 | 72 | **84** | evidência, verificação parcial, testar | impacto, aplicabilidade, novidade |
| Clipstral | 80 | 73 | **77** | aplicabilidade, evidência, novidade, testar | impacto, status de verificação |
| Aure v2 | 54 | 28 | **41** | aplicabilidade | impacto, evidência, novidade, verificação, recomendação |

## Rechecagem de fontes primárias em 04/12

### Dots
- Anúncio de **02/12/2026** é **expansão**, principalmente para Plus, e não lançamento original do produto.
- Fonte primária: https://openai.com/pt-BR/index/bringing-dots-to-more-people-in-chatgpt/
- A página oficial menciona mais de 10.000 plugins no diretório do ChatGPT; isso **não garante** integração de todos os plugins a qualquer conta ou aplicação.
- A classificação `verificado` informada pelo Claude diz respeito a fatos do anúncio, **não valida** promessas de automação e métricas de confiabilidade dos dots.
- Parecer: **testar**; apresentar controle, ações com aprovação e riscos de privacidade.

### Muse
- A Meta confirmou oficialmente a chegada ao Brasil em **03/12/2026**, fonte não acessada pelo Claude: https://about.fb.com/br/news/2026/12/muse-o-agente-pessoal-de-ia-da-meta-chega-ao-brasil/
- A Meta confirma português, site, aplicativos móveis, WhatsApp e conectores com **liberação gradual**, não universal.
- A classificação `parcial` do Claude é preservada no arquivo original; a lacuna documental relativa ao anúncio brasileiro foi sanada na rechecagem do ChatGPT. Funcionalidades, capacidade de execução e segurança operacional permanecem **não verificadas de forma independente nesta análise**.
- Parecer: **testar**; forte candidata à matéria principal conjunta com Dots. Não declarar vencedor sem teste comparável.

### Clipstral
- Anúncio em **30/11/2026**: https://mistral.ai/news/mistral-multimodal-embed/
- Repositório oficial: https://huggingface.co/mistralai/Mistral-Multimodal-Embed-1B (Apache 2.0, pesos e detalhes técnicos).
- Métricas comparativas são apresentadas pelo próprio fornecedor. Avaliar dados industriais reais e custo de inferência antes de recomendar adoção.
- Parecer: **testar**; destaque técnico.

### DeepL Aure v2
- Anúncio oficial **localizado e confirmado**, apesar de o Claude informar que não conseguiu encontrá-lo: https://www.deepl.com/en/press-release/aure-v2
- Data: **26/11/2026**, fora da janela editorial de 30/11 a 05/12. O número de 50% de menor atraso mediano vem de benchmark interno da DeepL; não tratá-lo como comparação independente.
- Parecer: **acompanhar**, mas **não colocar na seção de lançamentos desta edição**. Discordância de recomendação preservada no JSON.

## Pauta sugerida (não aprovada)

1. **Matéria principal:** "Agentes pessoais chegam ao dia a dia: o que muda com Dots e Muse?" — verificar diferenças de controle, disponibilidade e privacidade; separar experiência dos produtores de testes próprios.
2. **Destaque técnico:** "Clipstral: embeddings multimodais de pesos abertos para indústria e educação profissional".
3. **Acompanhamento futuro:** DeepL Aure v2 em tecnologia de tradução de voz, sem apresentá-lo como novidade da semana.

## Próximas decisões obrigatórias

- [ ] Editor decide para cada item: `aprovar para pauta`, `solicitar complemento` ou `não incluir na edição`.
- [ ] Revisar títulos, datas, licenças, alegações, disponibilidade, campos curtos de conteúdo público e links, sempre com fontes primárias.
- [ ] Montar o arquivo `novos-2026-12-06.json` **fora da raiz** e executar simulação `mesclar.py --simular --hoje 2026-12-06` no checkout atualizado da `main`, sem gravação.
- [ ] Reconciliar branch de release com commits recentes da `main` sem descartar alterações locais.
- [ ] Publicar apenas após autorização editorial **e** autorização separada para gravação no ambiente de produção.
- [ ] Sem publicação, deploy, merge ou inclusão de arquivos na raiz nesta etapa.

**Observação:** não registrar a diferença de status `verificado`/ `parcial` como prova de erro factual. Status descrevem o alcance da investigação de cada modelo. A indisponibilidade momentânea da URL para o Claude foi solucionada consultando a fonte primária, sem editar retroativamente a resposta original.
