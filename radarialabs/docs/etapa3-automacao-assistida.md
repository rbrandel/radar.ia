# Etapa 3 — Automação assistida (versão inicial)

## Escopo

Esta versão automatiza a preparação de solicitações independentes para ChatGPT e Claude e a conferência dos retornos. **Não chama APIs**, não agenda workflows, não modifica arquivos de produção e não publica conteúdo. A seleção e a aprovação humana continuam obrigatórias.

### Passo a passo

1. Faça a coleta e a triagem pelo painel como antes. Exporte somente os selecionados, por exemplo, `selecionados.json` com `sample_only: false`, `status: under_review` e os campos do contrato.
2. Na raiz do repositório, gere dois pedidos independentes:

```bash
python3 radarialabs/scripts/assist_pipeline.py prepare --batch selecionados.json --out /tmp/radarlabs-pedidos
```

3. Os arquivos `pedido-chatgpt.md` e `pedido-claude.md` contêm o mesmo lote, cada um com instruções independentes. Envie cada pedido ao respectivo modelo. **Não mostre o resultado de um ao outro.** Solicite apenas um array JSON seguindo `radarialabs/schemas/analysis.schema.json`.
4. Salve os resultados como `chatgpt.json` e `claude.json`.
5. Confira os retornos e gere um resumo de diferenças e pendências:

```bash
python3 radarialabs/scripts/assist_pipeline.py check --batch selecionados.json --chatgpt chatgpt.json --claude claude.json --out /tmp/radarlabs-conferencia
```

6. Consulte `summary.json` e `comparison.json`. Após conferir as fontes, registre as decisões no painel (Etapa 2.2). O output do script **não é** o arquivo de publicação do Radar.
7. Para testar:

```bash
python3 -m unittest discover -s radarialabs/tests -v
node --test radarialabs/tests/review-workflow.test.mjs
```

## Controles de segurança e de custo

- APIs e agendamento: **desabilitados**. Nenhum gasto de token é efetuado por estes scripts.
- Sem sobrescrita dos arquivos de saída: cada execução deve usar um diretório novo ou limpo conscientemente.
- Pacotes gerados podem conter informações fornecidas pelo usuário: guarde-os fora da pasta servida pelo site e **não faça commits** desses arquivos.
- Não inclua dados pessoais, sigilosos ou chaves nos lotes e nas análises.
- Links HTTPS e formato correto não equivalem à verificação factual.
- A pontuação ponderada organiza a comparação; divergências não são resolvidas automaticamente.
- Persistência editorial no painel continua local ao navegador, não é auditoria de múltiplos usuários.
- Nenhum workflow existente de sábado ou domingo foi modificado; não há arquivo `novos-AAAA-MM-DD.json` sendo criado.
- Os outputs incluem `publication_enabled: false`; publicar exigirá etapa própria e autorização explícita.

## Evolução futura

Após validar este processo, considerar **integrações opcionais** com APIs das duas IAs, por meio de um executor protegido (nunca JavaScript no navegador), com limite estrito por execução e por mês, armazenamento de segredos, política de retries, trilhas de auditoria, opt-in explícito e modo simulado padrão. Não habilitar execução automática ainda.
