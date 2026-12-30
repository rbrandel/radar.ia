# Supabase e enquetes

Os SQL numerados são uma **referência reconstruída para projeto novo**. O repositório não continha o esquema original. Não execute os scripts de criação sobre o banco atual.

## Conferência do projeto existente

1. Confirme um backup restaurável e abra o SQL Editor com acesso administrativo. Rode apenas `auditoria.sql`. A transação é somente leitura. Preserve os resultados em ambiente privado.
2. Confira RLS, políticas, concessões e funções privilegiadas. Revise outras funções expostas, provedores de autenticação, limites de cadastros anônimos, URLs de retorno permitidas e acessos administrativos.
3. Reproduza os casos de `tests/supabase.test.js` em homologação. Se houver diferenças, prepare uma migração específica para aquela versão, com plano de retorno.
4. Configure somente URL e chave publicável em `config.js`. Nunca coloque tokens privilegiados no Git. O site opera sem Supabase se ambos os campos estiverem vazios.

| Identidade | Permissões esperadas |
|---|---|
| Visitante sem sessão | Matérias públicas já no ar e totais agregados |
| Sessão anônima autenticada | Também ler, trocar e retirar o próprio voto em rodada aberta |
| Administrador cadastrado | Também ler rascunhos, agendadas, arquivadas e histórico, criar e atualizar matérias |

Nenhum desses clientes deve alterar diretamente votos, rodadas, administradores ou histórico. Não conceder exclusão de matérias ao cliente. Funções privilegiadas devem ter caminhos de pesquisa fixos, referências qualificadas e permissões explícitas.

## Instalação em projeto vazio

Execute `01-enquete.sql` e siga o [guia editorial](GUIA-MATERIAS.md). Ative sessões anônimas no Supabase Auth e configure limites de uso. O controle é por identidade da sessão e rodada. Limpar o navegador pode gerar outra identidade.

Na referência, o responsável pelo banco cadastra antecipadamente a rodada com os IDs exatos da lista aprovada. Exemplo para 03/01/2027 se a lista tiver apenas c1 e c2.

```sql
insert into public.rodadas (codigo, inicio, candidatos)
values ('2026-W53', date '2027-01-03', array['c1','c2']);
```

A chave segue a semana ISO da data de início. O período vai de domingo a sábado, inclusive, em Brasília. O dia 03/01/2027 pertence à última semana ISO de 2026. O cliente não cadastra rodadas. Se o banco existente usa outro mecanismo, confira a compatibilidade antes de abrir a votação.

Os testes locais usam PostgreSQL em memória via PGlite e simulam `auth.uid()` e `auth.users`. Não reproduzem o serviço HTTP, o envio de e-mails nem o ambiente real do Supabase.
