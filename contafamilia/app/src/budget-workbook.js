export const MONTHS_PT = ['Janeiro','Fevereiro','Março','Abril','Maio','Junho','Julho','Agosto','Setembro','Outubro','Novembro','Dezembro'];
const HEADER = ['Tipo','Categoria','Conta', ...MONTHS_PT];
const EXAMPLES = [
  ['Receita','Renda','Salário'],
  ['Receita','Renda','Aposentadoria'],
  ['Despesa','Moradia','Aluguel'],
  ['Despesa','Moradia','Energia'],
  ['Despesa','Alimentação','Mercado'],
  ['Despesa','Transporte','Combustível'],
  ['Despesa','Saúde','Medicamentos'],
  ['Despesa','Cartões','Fatura do cartão'],
];
const normalize = value => String(value ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g,'').trim().toLowerCase();
const rowKey = row => JSON.stringify([row.month,row.kind,row.label]);
const blank = value => value == null || String(value).trim() === '';

export function budgetMonthKey(year,index) {
  return `${year}-${String(index + 1).padStart(2,'0')}-01`;
}

export function budgetTemplate(xlsx,year) {
  const book = xlsx.utils.book_new();
  const sheet = xlsx.utils.aoa_to_sheet([HEADER,...EXAMPLES]);
  sheet['!cols'] = [{wch:13},{wch:18},{wch:27},...MONTHS_PT.map(() => ({wch:13}))];
  xlsx.utils.book_append_sheet(book,sheet,`Plano ${year}`);
  xlsx.utils.book_append_sheet(book,xlsx.utils.aoa_to_sheet([
    ['Como preencher'],
    ['Use Receita ou Despesa no campo Tipo.'],
    ['Edite ou exclua as linhas de exemplo e acrescente quantas contas precisar.'],
    ['Preencha os meses com números em reais. Células vazias são ignoradas; zero é um valor explícito.'],
    ['Salve como XLSX e importe pela aba Plano do Minha Conta Família.'],
  ]),'Como preencher');
  return book;
}

function spreadsheetCents(value) {
  const raw = typeof value === 'string' ? value.trim().replace(/^R\$\s*/, '') : value;
  const normalized = typeof raw === 'string' && raw.includes(',')
    ? raw.replace(/\./g,'').replace(',','.')
    : raw;
  if (typeof normalized !== 'number' && !/^\d+(?:\.\d{1,2})?$/.test(normalized)) return null;
  const number = Number(normalized);
  const cents = Math.round(number * 100);
  return Number.isSafeInteger(cents) && cents >= 0 && Math.abs(number * 100 - cents) < 0.00001 ? cents : null;
}

export function readBudgetTemplate(rows,year) {
  if (!HEADER.every((name,i) => normalize(rows[0]?.[i]) === normalize(name))) {
    return { entries:[], errors:['O cabeçalho da aba Plano está diferente do modelo. Baixe um novo modelo e copie os dados.'] };
  }
  const entries = [];
  const errors = [];
  const seen = new Set();
  rows.slice(1).forEach((row,index) => {
    if (!row.slice(3,15).some(value => !blank(value))) return;
    const line = index + 2;
    const [rawKind,rawCategory,rawLabel] = row;
    const type = normalize(rawKind);
    const kind = type === 'receita' ? 'income' : type === 'despesa' ? 'expense' : null;
    const label = String(rawLabel ?? '').trim();
    const category = String(rawCategory ?? '').trim();
    if (!kind || !label || label.length > 120 || category.length > 120) {
      errors.push(`Linha ${line}: informe Receita ou Despesa e uma conta de até 120 caracteres.`);
      return;
    }
    MONTHS_PT.forEach((month,i) => {
      const value = row[3+i];
      if (blank(value)) return;
      const amount_cents = spreadsheetCents(value);
      if (amount_cents === null) {
        errors.push(`Linha ${line}, ${month}: informe um valor em reais, igual ou maior que zero, com até duas casas decimais.`);
        return;
      }
      const entry = { month:budgetMonthKey(year,i), kind, label, category:category || null, amount_cents };
      const key = rowKey(entry);
      if (seen.has(key)) {
        errors.push(`Linha ${line}, ${month}: a conta “${label}” já aparece para esse mês.`);
        return;
      }
      seen.add(key);
      entries.push(entry);
    });
  });
  return { entries, errors };
}

export function previewBudgetDraft(entries,existing) {
  const values = new Map(existing.map(entry => [rowKey(entry),entry]));
  return entries.map(entry => {
    const prior = values.get(rowKey(entry));
    return { ...entry, prior, change:!prior ? 'new'
      : prior.amount_cents === entry.amount_cents && (prior.category || '') === (entry.category || '') ? 'equal' : 'changed' };
  });
}
