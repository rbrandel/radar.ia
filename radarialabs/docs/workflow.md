# Fluxo editorial experimental

1. **Coleta:** normalizar candidatos JSON com ID estável, URL e data.
2. **Validação:** executar `validate_candidates.py`; erros bloqueiam próximas etapas.
3. **Análises independentes:** enviar o mesmo lote aos dois modelos sem mostrar a saída do outro.
4. **Comparação:** por `candidate_id`, listar concordâncias e divergências, incluindo URLs e grau de verificação. Divergência não é resolvida automaticamente por voto.
5. **Curadoria humana:** revisar fontes primárias, testar quando possível, aprovar, rejeitar ou solicitar complemento.
6. **Publicação:** fora do escopo inicial; requer aprovação explícita e integração controlada.

## Evolução do painel
Filtros por semana, categoria, status e fonte; leitura lado a lado; diffs; evidências clicáveis; notas da curadoria; trilha de auditoria; botão de exportação sem publicação automática.
