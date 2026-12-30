# Teste do piloto familiar

Esta avaliação combina percursos simulados em Chromium com testes do banco.
São três personas fictícias, com rendas escolhidas para representar situações
distintas. A renda indicada é a massa de teste, sem pretensão de estimar a
média nacional. Não houve recrutamento ou observação de pessoas reais.

| Perfil | Tarefa e dispositivo simulado | Resultado |
|---|---|---|
| Sônia, 67 anos, renda fixa de R$ 5.200 | Em tela de 320 px, localizar uma conta próxima, abrir Despesas e dar baixa usando o teclado. | A conta apareceu na primeira tela, a navegação abriu o filtro do mês correto e o botão mudou para Pago. A página inteira coube na largura testada. |
| Lucas, 39 anos, renda familiar fixa de R$ 7.800 | Em tela de 390 px, conferir saldo e parcelas dos próximos 12 meses, copiar o plano anterior e ajustar o aluguel. | Conferiu os meses e salvou só a nova previsão de aluguel. O valor já salvo de renda foi preservado. |
| Marina, 44 anos, renda variável de referência de R$ 6.500 | No desktop, responder o diagnóstico, simular reserva e resgate, apagar respostas, gerar convite, exportar e solicitar e cancelar exclusão. | Recebeu orientação para renda variável, calculou R$ 200 mensais para uma meta de R$ 1.200 em seis meses e concluiu os controles de dados com serviços de e-mail simulados. |

## Achado e ajuste

- **Mês de destino pouco evidente em tela estreita.** Ao abrir Planejamento
  a partir do gráfico, a tela selecionava o mês de referência. Para copiar
  dezembro para janeiro, era preciso mudar também o mês após mudar o ano.
  Incluímos o destino por extenso junto aos botões de sugestão e o teste
  passou a confirmar que o aluguel entrou em janeiro.
- **Vencimento e aba de destino.** O atalho agora abre o mês da próxima
  conta e desloca o foco para o filtro. O teste por teclado verifica o foco
  e a mudança de status.
- **Gráfico com valores acessíveis.** Saldo e parcelas têm rótulos e
  valores em texto e uma tabela dos 12 meses.

## Como reproduzir

Com Node.js 24 e o Chromium instalado, rode `npm ci` e
`npm run test:personas`. Defina `MCF_TEST_BROWSER` se o executável não
estiver em `/usr/bin/chromium`. O teste sobe um servidor local, simula as
respostas do Supabase e usa dados fictícios. Veja também
`supabase/tests/family_self_service.sql` para os testes reais de política
de acesso e convites em uma transação revertida.

## Próximas melhorias para o teste com pessoas

1. Testar com familiares 60+, renda variável e casal que divide o orçamento.
   Medir tempo, erros e pedidos de ajuda para achar vencimentos, quitar uma
   fatura, ajustar o próximo mês e explicar o saldo.
2. Conferir o uso em Android e iPhone reais, com texto ampliado e leitor de
   tela. Priorizar a baixa e o seletor de mês se houver perda de foco.
3. Validar em uma URL fixa autorizada no Supabase o recebimento do e-mail de
   recuperação, a volta ao aplicativo e o cadastro inicial da pessoa convidada.
4. Definir quem tratará as solicitações de exclusão, a retenção de dados
   compartilhados e a transferência de uma família sem outro responsável.
