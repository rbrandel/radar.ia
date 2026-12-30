# Minha Conta Família

O piloto familiar usa Supabase Auth e PostgreSQL. Inclui visão mensal,
contas, receitas, despesas, transferências, metas, conquistas, importação
de faturas CSV/OFX e importação do plano de contas Excel com projeção de
cartões para 2027. A versão anterior com Apps Script fica em `legacy/`.

## Rodar no Codespace ou localmente

1. Use Node.js 24 e rode `npm ci` na raiz.
2. Rode `cp .env.example .env.local`. O exemplo aponta para o projeto
   dedicado e contém apenas a URL e a chave publicável que o navegador usa.
   Chaves administrativas nunca entram em variáveis `VITE_*`.
3. Rode `npm run dev -- --host 0.0.0.0` no Codespace e abra a porta
   **5173** com visibilidade privada. Localmente, use `npm run dev`.
4. No projeto de homologação, desative o cadastro público e disponibilize
   um usuário confirmado com senha de teste via **Authentication → Users**.
   Vincule o ID desse usuário a uma família conforme as instruções abaixo.
   Use dados fictícios para a primeira validação.
5. Para gerar o frontend estático, rode `npm run build`. O resultado
   fica em `dist/`.

## Primeiro teste da família

1. Entre com o login que já está vinculado a **Minha Família**.
2. Em **Contas**, cadastre uma conta bancária, uma conta de reserva e os
   cartões. Para vincular os tetos do Excel, use os nomes das linhas do
   plano, como **Nubank Rodrigo** e **Nubank Cíntia**.
3. Cadastre uma receita e uma despesa de exemplo, confira a competência na
   **Visão Geral** e teste a opção **Pago/Pendente**.
4. Em **Cartões Nubank**, selecione o cartão certo e importe os arquivos do
   titular. Os nomes dos CSVs no formato `AAAA-MM-DD` indicam o vencimento.
   Informe o vencimento manualmente para arquivos sem data no nome.
   A conciliação mostra compras, créditos e pagamentos em colunas separadas.
5. Em **Planejamento**, selecione ano e mês. Em **Montar meu plano**, cadastre
   uma receita ou despesa prevista e escolha se quer repetir até dezembro.
   Para preencher em Excel, use **Baixar modelo vazio**. A importação tem
   revisão antes de gravar, ignora células vazias e aceita zero explícito.
   Você também pode importar a planilha antiga com a aba **Contas 2027**.
   Por padrão, a revisão inclui só valores novos. Para aplicar diferenças,
   marque a opção de atualizar os valores existentes.
6. Para executar uma conta prevista, use **Lançar** na linha do mês.
   Confira a data, a conta e o valor antes de confirmar. A projeção segue
   editável, e o registro criado aparece nos lançamentos do mês.
7. Em **Despesas** ou **Cartões Nubank**, use **Marcar como paga** somente
   depois de quitar a fatura. O botão permite desfazer a baixa. Os totais
   pagos são atribuídos ao mês do lançamento manual ou do vencimento da
   fatura, conforme a origem do gasto.
8. Em **Metas & Conquistas**, vincule a meta à conta de reserva e atualize
   seu progresso pelo valor informado. Aportes podem ser registrados como
   transferências na aba **Contas**.

A projeção usa compras positivas como referência de gastos. A conciliação
e os gastos realizados incluem créditos. Pagamentos de fatura ficam fora
do gasto, já registrado pelas compras.

## Banco e acesso

A migração inicial cria espaços familiares, membros, contas e reservas,
faturas, lançamentos, orçamento mensal e metas. Valores ficam em centavos.
Créditos, transferências e pagamentos de fatura têm tipos próprios para que
relatórios possam distinguir consumo de movimentação interna. A chave de
origem da importação protege contra duplicação por conta.

RLS restringe as operações financeiras aos membros da família. Chaves
estrangeiras compostas impedem referências entre famílias. Clientes
autenticados têm acesso financeiro compartilhado dentro da própria família.
Criação de famílias, convites e alteração de membros são administrativos
nesta etapa. Os papéis de proprietário e membro registram o vínculo e a
administração de acesso ainda não está disponível no navegador.

## Homologação

1. Crie um projeto Supabase de homologação e desative o cadastro público
   em Authentication. Use convites para criar os primeiros usuários de teste.
2. Em um ambiente com Supabase CLI e Docker, rode `supabase start` e
   `supabase db reset` na raiz para aplicar a migração local. Teste com
   `psql 'postgresql://postgres:postgres@127.0.0.1:54322/postgres' -v ON_ERROR_STOP=1 -f supabase/tests/isolation.sql`.
   O script executa como administrador, simula as sessões e reverte a massa fictícia.
3. Para homologação remota, use `supabase login`, seguido de
   `supabase link --project-ref REFERENCIA_DE_HOMOLOGACAO`. Revise
   `supabase db push --dry-run` e aplique com `supabase db push`.
   Confira também a configuração do Auth no painel remoto. O `config.toml`
   configura o ambiente local.
4. Provisione vínculos pelo SQL Editor do ambiente de teste após criar os usuários.
   Crie uma linha em `public.households`, copie o ID retornado e insira os
   pares de `household_id` e `user_id` em `public.household_members`.
   Use o ID real de cada usuário em Authentication e defina `owner` ou `member`.

Use dados fictícios antes de validar com duas famílias. O frontend receberá somente a URL do Supabase e a chave
publicável. Credenciais administrativas ficam no servidor ou no
gerenciador de segredos. O piloto já permite convidar, exportar e solicitar exclusão. A cobrança fica para depois da validação familiar.


## Recursos do piloto e validação

A Visão Geral mostra vencimentos, despesas previstas, lançadas e pagas,
limites por categoria e a projeção de saldo e parcelas. O Planejamento
permite copiar o mês anterior ou revisar sugestões por despesas observadas.
**Dicas e metas** guarda preferências individuais e inclui simuladores
educacionais. Consulte o [relatório dos testes simulados](docs/teste-piloto.md).

### Acesso e dados

- O responsável pela família pode gerar um convite de uso único, válido
  por 48 horas. Compartilhe o link com a pessoa convidada. Ela entra com
  uma conta Supabase de e-mail confirmado. No piloto, o cadastro inicial
  de novos usuários continua pelo painel do Supabase.
- Para testar recuperação de senha por e-mail, adicione a URL exata do
  aplicativo com `?flow=recover` em **Authentication → URL Configuration →
  Redirect URLs** e confira a entrega pelo provedor configurado.
- A exportação JSON inclui os registros da família selecionada permitidos
  pela sessão. As preferências incluídas são apenas do usuário logado.
- O pedido de exclusão pode ser cancelado enquanto pendente. A análise
  administrativa usa `public.account_removal_requests`. O piloto registra
  o pedido, sem apagar automaticamente contas nem dados compartilhados.
  Antes da operação comercial, defina responsáveis, prazos e o procedimento
  de transferência de titularidade ou encerramento de espaços sem proprietário.

### Tarefas da família

Na aba **Tarefas da família**, um responsável registra a pessoa, a tarefa e
a data. A lista mostra o mês escolhido e permite concluir ou excluir uma
atividade. Os nomes são digitados pelo responsável.

O convite atual concede ao membro acesso ao orçamento familiar completo.
Antes de convidar crianças ou adolescentes, é necessário criar e testar
permissões específicas para limitar o que podem consultar e alterar.
