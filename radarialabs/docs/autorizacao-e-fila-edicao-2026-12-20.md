# Radar Mundial de IA — autorização e fila de publicação | 20/12/2026

**Registrado:** sábado, 19/12/2026, após autorização expressa do editor para publicar os **quatro lançamentos em 20/12**.

## Escopos de autorização

- Pauta: 4/4 aprovados com ressalvas.
- Textos: aprovados para preparar e simular.
- **Publicação dos exatos 4 lançamentos para 20/12: autorizada pelo editor nesta conversa.**
- Edições posteriores, matérias longas extras, alterações de infraestrutura e uso de APIs pagas: **não autorizados por este registro**.

## Arquivo publicado na fila, ainda NÃO processado

- Produção: `main:novos-2026-12-20.json`
- Commit: `02fd25d882ad26dfe64848c94d7b696335687b57`
- Itens: OpenAI Skydive; Gemini Agent; Anthropic e Arm / Model Hardware Standard; Claude Conjectures.
- A rota existente do GitHub Actions usa `cron: 0 11 * * 0` (domingo 08h Brasília), com atraso eventual do GitHub.
- O arquivo foi inspecionado após o commit e contém **4 itens e 10 campos exigidos por lançamento**.
- O último `main:data.json` confirmado ainda registrava `13 de Dezembro de 2026` e 18 ativos. Isso significa que **a publicação no portal ainda não ocorreu** no registro desta nota.
- Evitar acionar o workflow manualmente antes de 08h de 20/12.

## Revisão feita antes do envio à fila

- Quatro fontes HTTPS do fabricante; datas 14, 14, 16 e 17/12.
- Quatro itens dentro da janela editorial, limites de caracteres e valores de categoria/perfil/licença.
- Não foram encontrados títulos/organizações ou links idênticos no catálogo ativo e histórico de 13/12.
- Ressalvas explícitas em cada item: Skydive (suporte recente a Windows, planos/regiões), Gemini Agent (indisponibilidade inicial no Brasil), MHS (atualização de prévia de pesquisa, não produto homologado), Conjectures (hipóteses não comprovadas).
- Projeção somente leitura sobre os arquivos originais: **4 novos**, **0 atualizados**, **3 arquivados**, **19 ativos**, **47 históricos**.
- **O comando Python `mesclar.py --simular` não foi executado/confirmado no Codex nesta etapa**. A projeção não deve ser confundida com teste de integração executado.

## Verificação prevista

Foi criada uma automação de leitura em **20/12/2026 às 09h30 Brasília** para verificar workflow, data.json, quatro itens, remoção do arquivo de fila e deploy do GitHub Pages. A automação **não** faz dispatch, atualiza arquivos ou publica novamente.

**ID da tarefa:** `Automation_8378f7f94ab88191a271afe677ab84a6`

## Condição para declarar conclusão

Somente após observar o workflow de atualização executado com sucesso, `data.json` na edição de 20/12 com quatro itens, e implantação no site confirmada. Se não ocorrer, inspecionar logs e condições da fila antes de qualquer reexecução. **Não publicar duas vezes**.
