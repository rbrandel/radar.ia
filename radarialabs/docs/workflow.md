# Fluxo editorial experimental

1. **Coleta:** normalizar candidatos JSON com ID estável, URL e data.
2. **Validação:** executar `validate_candidates.py`; erros bloqueiam próximas etapas.
3. **Análises independentes:** enviar o mesmo lote aos dois modelos sem mostrar a saída do outro.
4. **Comparação:** por `candidate_id`, listar concordâncias e divergências, incluindo URLs e grau de verificação. Divergência não é resolvida automaticamente por voto.
5. **Curadoria humana:** revisar fontes primárias, testar quando possível, aprovar, rejeitar ou solicitar complemento.
6. **Publicação:** fora do escopo inicial; requer aprovação explícita e integração controlada.

## Evolução do painel
Filtros por semana, categoria, status e fonte; leitura lado a lado; diffs; evidências clicáveis; notas da curadoria; trilha de auditoria; botão de exportação sem publicação automática.

## Critérios editoriais a partir de 2027

O validador só aceita o estado `approved` para lotes reais, com fonte primária HTTPS, data de anúncio passada ou de hoje em Brasília, identificação do revisor humano em `reviewed_by`, data em `reviewed_on` e localização da evidência em `evidence`. O revisor preenche esses campos após consultar o original. O script não autentica o revisor nem comprova a veracidade da evidência.

Para uma comparação, use `category: "comparacao"`. Para aprovar, documente também

- `versions` com modelos, planos, versões, região e datas de acesso.
- `method` com a tarefa comum, entradas, configurações, tentativas, métricas, unidades, moeda, condições de custo e critério de avaliação. Guarde as saídas originais para reprodução em ambiente privado.
- `limitations` com o que não pôde ser testado, variações, vínculos comerciais e diferenças de condições.

Se não houver equivalência de condições, descreva as diferenças e evite declarar vencedor. Registre em `notes` as divergências e a decisão humana. Identifique resultados do fornecedor separadamente dos testes próprios e confira as fontes no idioma original.

Use `python3 -B radarialabs/scripts/validate_candidates.py radarialabs/data/lote.local.json` para validar um lote local. Arquivos `*.local.json` nessa pasta são ignorados pelo Git. Nenhum resultado vai automaticamente ao catálogo.
