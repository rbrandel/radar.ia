# Radar IA Labs — Etapa 2.2 · Analisar, comparar e decidir

O painel experimental agora fecha manualmente o circuito **Coletar → Selecionar → Analisar → Comparar → Decidir**, sem conexão automática com APIs e sem publicação.

## Operação

1. Gere candidatos com `python3 radarialabs/scripts/collect_weekly.py`.
2. No painel local (porta 8766), seção **Importação e triagem**, importe o JSON gerado. Selecione as novidades relevantes e clique em **Exportar selecionados (JSON)**.
3. Na seção **Análises reais e decisão editorial**, importe esse arquivo selecionado.
4. Baixe o mesmo lote para enviar aos dois provedores separadamente; solicite saída em **array JSON puro** seguindo `schemas/analysis.schema.json`. Use `prompts/chatgpt.md` e `prompts/claude.md`. Não mostre a resposta de um modelo ao outro.
5. Salve a resposta do ChatGPT como `chatgpt.json` e a do Claude como `claude.json`, cada qual contendo um array de objetos.
6. Importe cada arquivo no campo correspondente. O painel rejeita candidato desconhecido, provedor errado, notas fora de 0–5, evidências não HTTPS e duplicidade de candidato dentro do mesmo arquivo.
7. Examine a comparação, links de evidências e diferenças. Após ambas as análises, escolha **Aprovar para pauta**, **Solicitar complemento** ou **Rejeitar**, com justificativa.
8. Use **Exportar curadoria e evidências** para registrar candidatos, relatórios das IAs, decisões e data da exportação. Esse arquivo é **histórico local**, não corresponde ao formato `novos-AAAA-MM-DD.json` usado em produção e não autoriza publicação.

## Segurança

- Somente arquivos JSON até 1 MB, 500 candidatos e 500 análises por provedor.
- Conteúdo de terceiros é exibido usando `textContent`, sem HTML dinâmico.
- Links precisam começar com HTTPS; a interface não verifica a qualidade ou veracidade das fontes.
- A importação substitui o lote existente e reinicia análises e decisões, após confirmação. Atualizar análises do provedor reinicia as decisões para evitar aprovação baseada em versão anterior.
- Decisões ficam no `localStorage` deste navegador: não há autenticação, sincronização nem backup automático.
- A pontuação de 0 a 100 usa os pesos definidos no laboratório: impacto 35, aplicabilidade 30, evidência 25, novidade 10. Divergências são apresentadas mesmo quando há uma nota alta.
- Aprovação é uma **decisão editorial local**, não uma publicação nem verificação factual.
- Não introduzir tokens ou dados sigilosos em JSON importado.

## Testes

```bash
node --test radarialabs/tests/review-workflow.test.mjs
python3 -m unittest discover -s radarialabs/tests -v
python3 -m http.server 8766 --bind 127.0.0.1 --directory radarialabs
```

No navegador, testar lote correto, lote inválido, análise com provedor incorreto, análise incompleta, decisão e exportação. Manter `main` e os workflows atuais intactos.
