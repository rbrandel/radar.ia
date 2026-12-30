const total = values => values.reduce((sum,value) => sum + value,0);
const offsetDate = (day, offset) => {
  const date = new Date(day + 'T00:00:00Z');
  date.setUTCDate(date.getUTCDate() + offset);
  return date.toISOString().slice(0,10);
};

export function monthOffset(month, delta) {
  const index = Number(month.slice(0,4))*12 + Number(month.slice(5,7))-1 + delta;
  return `${Math.floor(index/12)}-${String(index%12+1).padStart(2,'0')}`;
}

export function upcomingBills(today, expenses, statements) {
  const through = offsetDate(today,7);
  const unpaid = [
    ...expenses.filter(t => !t.pago).map(t => ({ label:t.descricao, date:t.data, amount:t.valor, type:'Despesa' })),
    ...statements.filter(g => !g.paga && g.compras > g.creditos)
      .map(g => ({ label:g.label, date:g.vencimento, amount:g.compras-g.creditos, type:'Fatura' })),
  ];
  const ordered = unpaid.filter(t => t.date && t.date <= through)
    .sort((a,b) => a.date.localeCompare(b.date) || a.label.localeCompare(b.label,'pt-BR'));
  return { overdue:ordered.filter(t => t.date < today), upcoming:ordered.filter(t => t.date >= today), through };
}

export function budgetSuggestions(targetMonth, priorPlan, entries, lastCompleteMonth) {
  const prior = new Map(priorPlan.map(row => [JSON.stringify([row.kind,row.label]),row]));
  const history = new Map();
  const months = [lastCompleteMonth,monthOffset(lastCompleteMonth,-1),monthOffset(lastCompleteMonth,-2)]
    .filter(month => month < targetMonth);
  const observedMonths = new Set();
  for (const row of entries) {
    const month = row.month.slice(0,7);
    if (!months.includes(month) || !row.category) continue;
    const key = JSON.stringify(['expense',row.category]);
    if (!history.has(key)) history.set(key, { label:row.category, amounts:new Map() });
    const amounts = history.get(key).amounts;
    amounts.set(month,(amounts.get(month) || 0) + row.amount_cents);
    observedMonths.add(month);
  }
  const byMonth = priorPlan.map(row => ({ ...row, month:targetMonth+'-01',
    reason:'Valor previsto no mês anterior' }));
  const coveredCategories = new Set(priorPlan.filter(row => row.kind === 'expense').map(row => row.category || row.label));
  const averages = [...history.entries()].filter(([key,row]) => observedMonths.size >= 2 && !prior.has(key) && !coveredCategories.has(row.label))
    .map(([,row]) => ({
      month:targetMonth+'-01', label:row.label, category:row.label, kind:'expense',
      amount_cents:Math.max(0,Math.round(total([...row.amounts.values()])/observedMonths.size)),
      reason:`Média de ${observedMonths.size} meses encerrados com despesas registradas`,
    })).filter(row => row.amount_cents > 0);
  return { prior:byMonth, averages };
}

export function educationSteps(profile, period) {
  const actions = [];
  if (period.expense > period.income && period.income > 0) {
    actions.push({ kind:'gap', amount:period.expense-period.income });
  }
  if (profile.priority === 'cartao' && period.card > 0) {
    actions.push({ kind:'card', amount:period.card*0.1 });
  }
  if (profile.reserve === 'nao' || profile.priority === 'reserva') {
    actions.push({ kind:'reserve', variable:profile.income === 'variavel' });
  }
  if (profile.priority === 'investir') actions.push({ kind:'learn' });
  if (!actions.length) actions.push({ kind:profile.income === 'variavel' ? 'reserve' : 'review', variable:true });
  return actions.slice(0,3);
}

export function savingsSimulation(target, alreadySaved, months) {
  if (![target,alreadySaved,months].every(Number.isFinite) || target <= 0 || alreadySaved < 0 || !Number.isInteger(months) || months < 1) return null;
  return Math.ceil(Math.max(0,target-alreadySaved)*100/months)/100;
}
