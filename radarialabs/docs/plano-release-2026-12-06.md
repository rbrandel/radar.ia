# Plano de transição — edição de 06/12/2026

**Estado:** preparação em branch de release, sem publicacao. **Alvo:** domingo, 06/12/2026, 08:00, horário de Brasília.

## Estratégia: primeiro o novo processo, depois a nova interface

Nesta semana, publicar no **site atual** as novidades preparadas por coleta, triagem, análises independentes ChatGPT e Claude e curadoria aprovada. Isso é a adoção do processo novo na produção. Não significa publicar o painel interno do Labs ou lançar já um redesign completo.

A interface pública existente continua em `main`. O fluxo dominical atual lê apenas arquivos `novos-*.json` na raiz da `main`; o Labs e os rascunhos devem permanecer fora da raiz. **Não fazer merge de `radarialabs` inteira na `main`** para esta edição: há divergência de histórico, dados exemplificativos e ferramentas de curadoria sem autenticação de servidor.

## Janela de operação proposta

- **01–02/12:** validar scripts e escolher os critérios de conteúdo para a edição; não tocar na produção.
- **03/12:** executar coleta e triagem; selecionar candidatos e registrar fontes primárias.
- **04/12:** rodar análises independentes ChatGPT e Claude; revisar divergências.
- **05/12:** concluir curadoria, revisar datas e evidências, preparar arquivo no formato do publicador atual, testar `mesclar.py --simular` em checkout limpo da `main`.
- **Até 07:30 de 06/12:** somente após aprovação humana, enviar o `novos-2026-12-06.json` final para a raiz da `main`; o GitHub Actions da `main` deve processar a edição às 08:00 (pode atrasar).
- **Após a execução:** verificar workflow, `data.json`, cópia embutida do `index.html`, página pública, links e experiência móvel. Se houver problema, acionar o plano de reversão.

**Ponto de corte:** se testes ou evidências não estiverem completos até 05/12, usar o processo atual para a edição 06/12 e prosseguir com a migração posteriormente.

## Conversão para conteúdo público

O arquivo exportado pelo Labs possui `candidates`, `analyses` e `decisions`. **Ele não é compatível** com `novos-*.json`. Execute o preparador somente para montar uma lista de rascunhos:

```bash
python3 radarialabs/scripts/prepare_release.py \
  --export /caminho/privado/radarlabs-curadoria.json \
  --out /caminho/privado/draft-2026-12-06.json
python3 -m unittest discover -s radarialabs/tests -v
```

O JSON de rascunho contém campos nulos obrigatórios. **Não copie esse rascunho para a raiz.** Para a entrega final, preencha e confira cada lançamento no formato atual:

```json
{
  "d": "2026-12-04",
  "n": "Nome confirmado",
  "o": "Empresa confirmada",
  "c": "modelos",
  "p": "dev",
  "l": "nao-informada",
  "s": "Descrição factual confirmada pela fonte",
  "a": "Vantagem sustentada pela fonte",
  "t": "Dica de teste com ressalvas adequadas",
  "f": {"n": "Fonte oficial", "u": "https://example.org/anuncio-confirmado"}
}
```

A data `d` representa o **anúncio/lançamento confirmado**, nunca a data de inclusão no catálogo OpenRouter, de criação no GitHub ou de publicação da própria edição. Não inventar fornecedor, licença, acesso, preços, métricas ou disponibilidade. Ajustar `c` e `p` aos valores aceitos pela produção. O exemplo acima é um **modelo**, não uma notícia real.

Teste antes de colocar um arquivo na raiz:

```bash
python3 mesclar.py /caminho/privado/novos-2026-12-06.json --simular --hoje 2026-12-06
```

`--hoje` é simulação do domingo, não uma forma de antecipar a publicação real. O publicador atual será o único responsável por atualizar produção; não criar workflow paralelo.

## Critérios de liberação

- [ ] Os dois JSONs de análises foram validados e reconciliados por ID.
- [ ] As decisões aprovadas têm justificativa e evidências primárias conferidas.
- [ ] `novos-2026-12-06.json` contém somente conteúdo aprovado, no contrato de `mesclar.py`.
- [ ] `mesclar.py --simular --hoje 2026-12-06` retorna sucesso em checkout atualizado da `main`.
- [ ] `main` está atualizada; não há arquivos antigos `novos-*.json` aguardando processamento.
- [ ] Há backup do `data.json` e `index.html` antes do deploy.
- [ ] Links funcionam, datas conferem e layout funciona em smartphone.
- [ ] Há aprovação humana explícita para colocar o arquivo de edição na raiz da `main`.

## Reversão

Antes de publicar, guardar os commits SHA do `index.html`, `data.json` e `arquivo_historico.json`. Se houver problema, parar novos envios, inspecionar o commit do workflow e reverter apenas as mudanças da edição em commit específico, com revisão, evitando `git reset --hard` ou push forçado em `main`. Validar novamente o site após a reversão. Não desfazer mudanças independentes de outros colaboradores.

## Interface publica redesenhada (outra entrega)

Não liberar um redesign sem homologação visível e testes de navegador. O painel editorial do Labs tem `localStorage` e nenhuma autenticação server-side; **não colocá-lo no GitHub Pages público**. Etapa 4 permanece dedicada à homologação protegida e futura persistência autenticada. A mudança de navegação pública por perfil deve passar por uma release independente depois desta semana.
