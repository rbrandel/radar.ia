# Publicação Autônoma v2 — procedimento editorial

## Estado e limites
Proposta para homologação: a branch de produção não deve ser alterada até a aprovação do PR. O pacote aprovado continua compatível com o mesclar.py original. Nenhuma credencial nova, infraestrutura, API paga ou alteração do Supabase é necessária para os testes. O repositório é público: não inclua informação reservada nos pacotes ou manifestos.

## Sábado: preparação e aprovação
1. Gerar e confrontar a curadoria, verificar fontes, datas, duplicidades e simular o pacote no mesclar.py.
2. Apresentar **o conteúdo exato** a Rodrigo, com a data de edição (domingo). Não criar manifesto antes da aprovação definitiva. Revisão posterior invalida a aprovação; solicitar nova decisão e recalcular SHA-256.
3. Depois da aprovação, colocar `novos-AAAA-MM-DD.json` e `publicacao/aprovacoes/AAAA-MM-DD.json` juntos no mesmo commit na main **apenas depois da homologação desta v2**. O registro é feito pelo operador/assistente que recebeu a autorização explícita; não é uma aprovação automática.
4. O manifesto tem exatamente os seis campos abaixo. Exemplo ilustrativo, não é autorização real (substituir datas e hash):
```json
{"edicao":"2026-12-27","status":"aprovado","aprovado_por":"Rodrigo Brandelero","aprovado_em":"2026-12-26T18:00:00-03:00","arquivo":"novos-2026-12-27.json","sha256":"<SHA-256 dos bytes exatos do pacote>"}
```
Calcular o hash com `sha256sum novos-2026-12-27.json` ou `python3 -c 'import hashlib,pathlib;print(hashlib.sha256(pathlib.Path("novos-2026-12-27.json").read_bytes()).hexdigest())'`. Não renomear/reformatar o pacote depois de calcular.
O manifesto registra o ato editorial e vincula a integridade dos bytes; **não é uma assinatura digital de identidade**. A confiança depende de quem tem permissão de escrita no repositório. Não ampliar permissões ou adicionar segredos.

## Domingo: execução
- Janela rígida: domingo, 08:00 até 23:59 Brasília. Tentativas 08:00, 08:07, 08:17, 08:37, 09:07, 10:07, 13:07, 19:07. Os minutos alternativos reduzem a dependência do cron no início da hora; o GitHub pode atrasar ou descartar execuções.
- Um commit de aprovação na main também pode disparar o workflow (o portão impede publicação antes das 08h ou fora do domingo).
- Sem manifesto: não publica. Com pacote sem manifesto, hashes divergentes, aprovador/data inválidos, duplicidade ativa/histórica ou dados inválidos: falha sem push.
- Somente o pacote com data deste domingo é processado. Arquivos de outras datas não são consumidos; investigar pendências antigas antes de um novo agendamento.
- Simula o mesclar.py original, processa no checkout efêmero, valida catálogo e cópia HTML, grava recibo persistente em `publicacao/recibos/AAAA-MM-DD.json` e remove somente o pacote consumido. O manifesto permanece.
- Commit/push escopado a data.json, arquivo_historico.json, index.html, pacote consumido e recibo. Sem rebase automático: se a main avançou durante o processamento, o push não fast-forward falha; a próxima execução reavalia a main atual.
- Execuções simultâneas são serializadas pelo grupo radar-atualizacao. Se já houver recibo consistente, não republica; revalida o portal.
- Confirma conteúdo JSON e fallback HTML públicos, não apenas HTTP 200, com repetição limitada. Segunda-feira às 08:17, auditoria somente leitura detecta aprovação de domingo sem recibo ou divergência na publicação. Falhas aparecem em Actions; o recebimento de notificações depende das preferências do GitHub. Não há garantia de e-mail nem disparo no minuto exato.
- O deploy atual do Pages foi observado funcionando em 20/12; a documentação do GitHub alerta que pushes feitos com GITHUB_TOKEN não iniciam builds de Pages em geral. A v2 confirma a publicação, mas não altera o modo de deploy ou credenciais. Se o ambiente real não propagar o push, avaliar uma migração para deploy explícito com GitHub Actions mediante homologação e autorização separada.

## Homologação
```sh
PYTHONDONTWRITEBYTECODE=1 python3 -m unittest discover -s tests -p 'test_publicar_radar.py' -v
```
Testes com dados fictícios em diretórios temporários. PRs e execuções manuais em branches não-main executam só testes, nunca publicação. A execução real em main só será habilitada pelo merge homologado.

## Operação em falhas
1. Verificar Actions e o último commit/recibo. Se não houve push, corrigir o motivo e deixar a próxima tentativa ocorrer dentro do domingo.
2. Se o recibo existe e o portal está desatualizado, verificar Pages; não reenviar o pacote.
3. Se todas as tentativas de domingo falharem, a auditoria de segunda alerta no Actions (não reedita nem publica na segunda). Obter autorização editorial para outra data; não publicar uma edição antiga silenciosamente.
4. Para desfazer a v2, usar um PR de reversão da mudança, sem reverter conteúdos editoriais já publicados.
