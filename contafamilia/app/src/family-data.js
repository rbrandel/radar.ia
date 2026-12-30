const PAGE = 500;

export function cents(value, allowZero = false) {
  const n = Math.round(Number(value) * 100);
  if (String(value).trim() === '' || !Number.isSafeInteger(n) || n < (allowZero ? 0 : 1)) {
    throw new Error('Informe um valor válido.');
  }
  return n;
}

function date(value) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value ?? '') ||
      new Date(value + 'T00:00:00Z').toJSON()?.slice(0, 10) !== value) {
    throw new Error('Informe uma data válida.');
  }
  return value;
}

async function readAll(client, table, columns, family) {
  const rows = [];
  for (let offset = 0; ; offset += PAGE) {
    const result = await client.from(table).select(columns).eq('household_id', family)
      .order('id').range(offset, offset + PAGE - 1);
    if (result.error) throw result.error;
    rows.push(...result.data);
    if (result.data.length < PAGE) return rows;
  }
}

async function write(query) {
  const result = await query;
  if (result.error) throw result.error;
  return result.data;
}

const amount = entry => Number(entry.amount_cents) / 100;

export function parsePlanRows(rows) {
  const byYear = new Map();
  const december = [];
  for (const row of rows) {
    const receita = row.kind === 'income';
    const year = Number(row.month.slice(0,4));
    if (row.month === '2026-12-01') december.push({ item:row.label, receita, valor:amount(row) });
    const plan = byYear.get(year) || new Map();
    byYear.set(year,plan);
    const key = JSON.stringify([row.kind, row.label]);
    if (!plan.has(key)) plan.set(key, { item:row.label, categoria:row.category, receita, meses:Array(12).fill(0), ids:Array(12).fill(null) });
    const line = plan.get(key);
    const index = Number(row.month.slice(5,7)) - 1;
    line.meses[index] = amount(row);
    line.ids[index] = row.id ?? null;
  }
  return rows.length ? { byYear:Object.fromEntries([...byYear].map(([year,lines]) => [year,[...lines.values()]])),
    dez2026:december, entries:rows.map(row => ({...row,amount_cents:Number(row.amount_cents)})) } : null;
}

export function makePlanRows({ lines, year, december = [] }) {
  const rows = new Map();
  function add(item, month, value) {
    const kind = item.receita ? 'income' : 'expense';
    const label = item.item.trim();
    const key = JSON.stringify([month, kind, label]);
    const total = (rows.get(key)?.amount_cents ?? 0) + cents(value, true);
    if (!Number.isSafeInteger(total)) throw new Error('Total do plano acima do limite.');
    rows.set(key, { month, kind, label, amount_cents:total, category:item.categoria || null });
  }
  lines.forEach(item => item.meses.forEach((value, index) => {
    add(item, `${year}-${String(index + 1).padStart(2, '0')}-01`, value);
  }));
  december.forEach(item => add(item, '2026-12-01', item.valor));
  return [...rows.values()];
}

export async function loadFamily(client, family) {
  const [accounts, tx, goals, statements, budget] = await Promise.all([
    readAll(client, 'accounts', 'id,name,kind', family),
    readAll(client, 'transactions', 'id,account_id,transfer_to_account_id,statement_id,occurred_on,kind,description,amount_cents,category,paid,created_by,source_key', family),
    readAll(client, 'savings_goals', 'id,account_id,name,target_cents,current_cents,target_date', family),
    readAll(client, 'statements', 'id,due_date,paid', family),
    readAll(client, 'budget_entries', 'id,month,kind,label,category,amount_cents', family),
  ]);
  const accountNames = Object.fromEntries(accounts.map(({id,name}) => [id,name]));
  const statementsById = Object.fromEntries(statements.map(s => [s.id,s]));
  const row = t => ({
    row:t.id, data:t.occurred_on, descricao:t.description, valor:amount(t),
    categoria:t.category || 'Outros', pago:t.paid, usuario:t.created_by,
    conta:accountNames[t.account_id], destino:accountNames[t.transfer_to_account_id], origem:t.source_key,
  });
  const metas = goals.map(g => ({
    row:g.id, nome:g.name, valor:Number(g.target_cents)/100,
    atual:Number(g.current_cents)/100, prazo:g.target_date?.slice(0,7) || '',
  }));
  return {
    accounts:accounts.sort((a,b) => a.name.localeCompare(b.name,'pt-BR')), metas, plano:parsePlanRows(budget),
    receitas:tx.filter(t => t.kind === 'income').map(t => ({ ...row(t), fonte:t.description })),
    despesas:tx.filter(t => t.kind === 'expense' && !t.statement_id).map(row),
    transferencias:tx.filter(t => t.kind === 'transfer').map(row),
    cartao:tx.filter(t => t.statement_id).map(t => ({
      ...row(t), titular:t.account_id, fatura:statementsById[t.statement_id]?.due_date.slice(0,7),
      vencimento:statementsById[t.statement_id]?.due_date, tipo:t.kind,
      faturaId:t.statement_id, faturaPaga:statementsById[t.statement_id]?.paid === true,
      valor:amount(t) * (t.kind === 'expense' ? 1 : -1),
    })),
  };
}

export function cardKind(description, value) {
  if (/^(pagamento recebido|pagamento da fatura|pagamento de fatura|pagamento efetuado|pagamento)$/i.test(description.trim())) {
    return 'statement_payment';
  }
  return value < 0 ? 'refund' : 'expense';
}

export async function cardSourceKey(item) {
  const text = JSON.stringify([item.vencimento,item.data,item.descricao,
    cents(Math.abs(item.valor)),cardKind(item.descricao,item.valor),item.seq]);
  const bytes = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text));
  return 'fatura:' + Array.from(new Uint8Array(bytes), byte => byte.toString(16).padStart(2,'0')).join('');
}

async function statementFor(client, family, card, dueDate) {
  const key = { household_id:family, account_id:card, due_date:date(dueDate) };
  await write(client.from('statements').upsert(key, {
    onConflict:'household_id,account_id,due_date',ignoreDuplicates:true,
  }));
  return write(client.from('statements').select('id').match(key).single());
}

async function importCard(client, family, items) {
  const rows = new Map();
  const statements = new Map();
  for (const item of items) {
    const key = JSON.stringify([item.titular,item.vencimento]);
    if (!statements.has(key)) statements.set(key, await statementFor(client,family,item.titular,item.vencimento));
    const source_key = await cardSourceKey(item);
    rows.set(source_key, {
      household_id:family, account_id:item.titular, statement_id:statements.get(key).id,
      occurred_on:date(item.data), kind:cardKind(item.descricao,item.valor),
      description:item.descricao, amount_cents:cents(Math.abs(item.valor)), category:item.categoria, source_key,
    });
  }
  const inserted = await write(client.from('transactions').upsert([...rows.values()], {
    onConflict:'household_id,account_id,source_key',ignoreDuplicates:true,
  }).select('id'));
  return { inseridos:inserted.length, ignorados:items.length-inserted.length };
}

export async function familyAction(client, family, action, args, ui) {
  const [value, second, third] = args;
  const base = { household_id:family };
  const change = (table, id, row, kind) => {
    if (!id) throw new Error('Registro inválido.');
    let query = (row ? client.from(table).update(row) : client.from(table).delete())
      .eq('household_id',family).eq('id',id);
    if (kind) query = query.eq('kind',kind);
    return write(query.select('id').single());
  };
  if (!family) throw new Error('Selecione uma família.');
  switch (action) {
    case 'apiAddConta':
      await write(client.from('accounts').insert({ ...base, name:value.nome, kind:value.tipo }));
      break;
    case 'apiEditConta':
    case 'apiDeleteConta':
      await change('accounts',value,action === 'apiEditConta' ? {name:second} : null);
      break;
    case 'apiAddReceita':
    case 'apiAddDespesa':
    case 'apiAddTransferencia': {
      const kind = {apiAddReceita:'income', apiAddDespesa:'expense', apiAddTransferencia:'transfer'}[action];
      if (!value.conta) throw new Error('Cadastre e selecione uma conta.');
      await write(client.from('transactions').insert({
        ...base, account_id:value.conta, transfer_to_account_id:value.destino || null,
        occurred_on:date(value.data), kind, description:value.fonte || value.descricao,
        amount_cents:cents(value.valor), category:value.categoria || null, source_key:value.origem || null, paid:kind !== 'expense',
      }));
      break;
    }
    case 'apiAddMeta':
      if (!ui.goalAccount) throw new Error('Selecione a conta da meta.');
      await write(client.from('savings_goals').insert({
        ...base, account_id:ui.goalAccount, name:value.nome, target_cents:cents(value.valor),
        current_cents:cents(value.atual || 0,true), target_date:value.prazo ? date(value.prazo+'-01') : null,
      }));
      break;
    case 'apiPagarFatura':
      await change('statements',value,{paid:second});
      break;
    case 'apiTogglePago':
      await change('transactions',value,{paid:second},'expense');
      break;
    case 'apiUpdateMeta':
      await change('savings_goals',value,{current_cents:cents(second,true)});
      break;
    case 'apiDeleteItem':
      await change(value === 'meta' ? 'savings_goals' : 'transactions',second,null,
        { receita:'income', despesa:'expense', transferencia:'transfer' }[value]);
      break;
    case 'apiUpdateItem': {
      if (value === 'meta') {
        await change('savings_goals',second,{
          name:third.nome, target_cents:cents(third.valor), current_cents:cents(third.atual,true),
          target_date:third.prazo ? date(third.prazo+'-01') : null,
        });
        break;
      }
      const row = { occurred_on:date(third.data), description:third.fonte || third.descricao,
        amount_cents:cents(third.valor), category:third.categoria || null };
      if (value === 'despesa') row.paid = third.pago;
      if (value === 'cartao') {
        if (!ui.card || !third.titular) throw new Error('Selecione o cartão.');
        const statement = await statementFor(client,family,third.titular,third.vencimento);
        row.account_id = third.titular;
        row.statement_id = statement.id;
      }
      await change('transactions',second,row,{ receita:'income', despesa:'expense', cartao:ui.card?.tipo }[value]);
      break;
    }
    case 'apiImportCartao':
      return { ok:true, ...await importCard(client,family,value) };
    case 'apiEditPlano': {
      const month = date(value.month);
      const kind = value.income ? 'income' : 'expense';
      const amount_cents = cents(value.total,true);
      if (value.id) {
        await write(client.from('budget_entries').update({amount_cents})
          .eq('household_id',family).eq('id',value.id).eq('month',month).select('id').single());
      } else {
        await write(client.from('budget_entries').insert({
          ...base, month, kind, label:value.label, category:value.category || null, amount_cents,
        }));
      }
      break;
    }
    case 'apiSavePlano': {
      const saved = await write(client.rpc('save_budget_draft',{
        target_household:family, entries:value.entries, overwrite:value.overwrite,
      }));
      return { ok:true, saved };
    }
    default:
      throw new Error('Operação indisponível.');
  }
  return { ok:true };
}
