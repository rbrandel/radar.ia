# Parecer de pré-curadoria — Radar de IAs · Edição 06/12/2026

**Consulta realizada em:** 04/12/2026 (fontes primárias e documentação oficial).  
**Status:** análise inicial **do ChatGPT**; **Claude ainda não analisou**; nenhuma decisão humana de aprovação final registrada.  
**Ambiente:** branch experimental `release/2026-12-06`. Arquivos são visíveis no GitHub público, mas não foram publicados no site Radar; nenhum conteúdo privado foi incluído.  
**Janela adotada:** 30/11 a 05/12 (até o momento da apuração, 04/12).

## Síntese para o editor

| Pauta | Data verificável do evento | Pontuação editorial ChatGPT* | Recomendação | Motivo |
| --- | --- | ---: | --- | --- |
| Meta Muse chega ao Brasil | 03/12/2026 | 95/100 | **Testar; forte candidata ao destaque** | Fonte primária brasileira e aplicações práticas para cidadãos e PMEs |
| ChatGPT Dots expande acesso | 02/12/2026 | 93/100 | **Testar; forte candidata ao destaque** | Expansão real para Plus, agentes contínuos; não é novo lançamento original |
| Mistral Multimodal Embed / Clipstral | 30/11/2026 | 80/100 | **Testar; candidata técnica** | Licença Apache 2.0 e pesos acessíveis; resultados de benchmark ainda são alegações do fabricante |
| DeepL Aure v2 | 26/11/2026 | 54/100 | **Acompanhar; adiar da seção semanal** | Fora da janela, sem português nos seis idiomas iniciais; benchmark de latência interno |

* Pontuação **subjetiva de relevância editorial**, não avaliação independente de desempenho. Fórmula: `(impacto×35 + aplicabilidade×30 + evidencia×25 + novidade×10) / 5`.

## 1. Muse (03/12/2026)
- **Fato verificado:** apresentação oficial do lançamento brasileiro, em português e para maiores de 18 anos, no site, Android, iOS e WhatsApp: https://about.fb.com/br/news/2026/12/muse-o-agente-pessoal-de-ia-da-meta-chega-ao-brasil/
- **Detalhes oficiais:** mais de 20 parceiros no Brasil, com conectores gradualmente liberados: https://about.fb.com/br/news/2026/12/muse-chega-ao-brasil-conectado-as-marcas-que-fazem-parte-do-dia-a-dia-dos-brasileiros/
- **Aplicabilidade a investigar:** agendamento, viagens, atendimento e comércio conversacional para serviços e PMEs; educação profissional (orientação sobre cursos) como hipótese de uso.
- **Ressalvas:** funcionalidades específicas dependem de liberação; alegações de segurança e proteção de credenciais são da Meta; não houve avaliação técnica independente nesta rodada.

## 2. Dots (02/12/2026)
- **Fato verificado:** OpenAI anunciou expansão global aos usuários Plus e aumento de disponibilidade em outros planos: https://openai.com/pt-BR/index/bringing-dots-to-more-people-in-chatgpt/
- **Evento original:** lançamento inicial em 29/09/2026: https://openai.com/index/introducing-dots/
- **Aplicabilidade a investigar:** monitoramento de mudanças, coordenação de tarefas e assistência proativa em projetos, atendimento e operações.
- **Ressalvas:** recursos e cotas podem variar por plano e região; a Carteira do ChatGPT citada no anúncio está disponível somente nos EUA. As capacidades comunicadas pelo fornecedor não equivalem à validação por teste prático.

## 3. Clipstral (30/11/2026)
- **Fato verificado:** Mistral anunciou modelo de embeddings de imagem/vídeo/texto multilíngue: https://mistral.ai/news/mistral-multimodal-embed/
- **Verificação técnica complementar:** repositório de pesos e licença Apache 2.0: https://huggingface.co/mistralai/Mistral-Multimodal-Embed-1B
- **Aplicabilidade a investigar:** busca de peças por foto, catálogos industriais, vídeos técnicos, bancos visuais de capacitação profissional e deduplicação.
- **Ressalvas:** benchmarks comparativos apresentados pela Mistral, necessidade de medir processamento e custos reais, precauções ao executar `trust_remote_code=True`.

## 4. Aure v2 (26/11/2026)
- **Fato verificado:** anúncio de 26/11 pela DeepL: https://www.deepl.com/en/press-release/aure-v2
- **Alegação:** 50% de redução de latência mediana em benchmark interno do fornecedor.
- **Limitação concreta:** idiomas iniciais inglês, alemão, francês, espanhol, japonês e coreano; sem português.
- **Decisão proposta:** acompanhar no Radar ou produzir matéria específica em outra edição; não tratar como novidade de 30/11–05/12.

## Divergências: status real
**Não existe ainda um relatório do Claude.** Portanto, não há consenso ou divergência entre modelos calculado. Questões para buscar no segundo relatório:
1. Dots × Muse: facilidade de uso, controles de ações sensíveis, contexto brasileiro, conectores disponíveis e alcance real.
2. Clipstral: peso da licença open-weight versus limites de execução e ausência de benchmark independente.
3. Aure v2: atualidade editorial versus relevância técnica.
4. Alegações de fornecedores: usar `verification: parcial` quando o anúncio foi conferido mas performance e experiência não foram testadas.

## Fluxo de operação (sem qualquer publicação)

1. Usar `lote-selecionados.json` no módulo **Análises reais** do Labs, quando o ambiente privado estiver acessível.
2. Importar `analise-chatgpt.json` no campo ChatGPT.
3. Executar `pedido-claude.md` em uma conversa separada no Claude. Salvar o retorno JSON como `claude.json` em local privado. A análise do Claude deve ser genuinamente independente.
4. Importar `claude.json` no campo Claude e conferir divergências.
5. Só depois solicitar decisão humana para cada item, com justificativa. Não fabricar aprovações nem arquivo `novos-2026-12-06.json`.
6. Se a etapa 4 ainda impedir acesso ao painel, comparar os dois JSONs manualmente, com registro de divergências e decisões. Não usar essa solução como persistência final.

**Sem autorização de publicação. A branch `main` e o workflow dominical permanecem inalterados.**
