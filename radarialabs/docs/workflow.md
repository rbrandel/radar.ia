# Fluxo editorial experimental

1. **Coleta:** normalizar candidatos JSON com ID estável, URL e data.
2. **Validação:** executar `validate_candidates.py`; erros bloqueiam próximas etapas.
3. **Análises independentes:** enviar o mesmo lote aos dois modelos sem mostrar a saída do outro.
4. **Comparação:** por `candidate_id`, listar concordâncias e divergências, incluindo URLs e grau de verificação. Divergência não é resolvida automaticamente por voto.
5. **Curadoria humana:** revisar fontes primárias, testar quando possível, aprovar, rejeitar ou solicitar complemento.
6. **Publicação:** fora do escopo inicial; requer aprovação explícita e integração controlada.

## Evolução do painel
Filtros por semana, categoria, status e fonte; leitura lado a lado; diffs; evidências clicáveis; notas da curadoria; trilha de auditoria; botão de exportação sem publicação automática.

## Consolidação e prioridade da fila

Cada modelo atribui uma nota inteira de 0 a 5 para cada critério. Use 0 para ausência de mérito ou suporte no critério, 3 para avaliação intermediária e 5 para avaliação alta.

| Critério | Peso | Pergunta editorial |
| --- | ---: | --- |
| Impacto | 35% | Quanto muda o trabalho dos públicos do Radar? |
| Aplicabilidade | 30% | Há um caso de uso concreto e condições para testá-lo? |
| Evidência | 25% | As fontes e a metodologia sustentam o que foi anunciado? |
| Novidade | 10% | Há uma mudança material em relação ao que já existe? |

Para cada critério, calcule a média das duas notas e divida por 5. Multiplique pelos respectivos pesos em pontos, some e arredonde ao inteiro mais próximo, com meios para cima. Por exemplo, médias de 4,5, 3,5, 2,5 e 4 geram 73/100. Qualquer diferença de nota, recomendação ou verificação aparece como divergência. Uma concordância de verificação baixa é motivo para examinar a fonte.

Candidatos coletados e em revisão integram a fila. A prioridade é decrescente, com itens sem pontuação no fim. A pontuação e a aprovação simulada exigem as duas análises. Pedir complemento mantém o item na fila. Aprovar ou rejeitar remove o item da fila e registra a justificativa no histórico local.
