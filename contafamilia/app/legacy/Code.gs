/* ===================== CONFIG ===================== */
const VERSION  = 'v6';
const SHEET_ID = 'CONFIGURE_AQUI';
// Abas "Contas 2026"/"Contas 2027" precisam estar numa planilha GOOGLE (não .xlsx).
// Se estiverem em outra planilha, coloque o ID dela aqui:
const PLANO_ID = SHEET_ID;

// Defina as senhas (se já usava outras, mantenha as mesmas)
const USERS = {
  rodrigo: { nome: 'Rodrigo', senha: 'TROQUE_AQUI' },
  cintia:  { nome: 'Cíntia',  senha: 'TROQUE_AQUI' }
};

const SCHEMA = {
  Receitas: ['data','fonte','valor','usuario'],
  Despesas: ['data','categoria','descricao','valor','pago','usuario'],
  Metas:    ['nome','valor','atual','prazo','usuario'],
  Cartao:   ['data','descricao','valor','categoria','titular','fatura','hash','usuario']
};
const TIPO = { receita:'Receitas', despesa:'Despesas', meta:'Metas', cartao:'Cartao' };
const TXT  = ['data','prazo','fatura','hash','descricao','fonte','nome','categoria','titular'];
const TITULARES = ['Rodrigo','Cintia'];

const API = {
  apiLogin, apiGetData, apiAddReceita, apiAddDespesa, apiAddMeta,
  apiTogglePago, apiUpdateMeta, apiUpdateItem, apiDeleteItem,
  apiImportCartao, apiGetPlano, apiSavePlano
};

/* ===================== ROTAS ===================== */
function doGet() {
  return out({ ok:true, version:VERSION, actions:Object.keys(API) });
}

function doPost(e) {
  const lock = LockService.getScriptLock();
  try {
    lock.waitLock(25000);
    const b  = JSON.parse(e.postData.contents);
    const fn = API[b.action];
    if (!fn) return out({ ok:false, message:'Ação inválida: ' + b.action + ' (servidor ' + VERSION + ')' });
    return out(fn.apply(null, b.args || []));
  } catch (err) {
    if (err && err.expired) return out({ ok:false, expired:true, message:'Sessão expirada. Entre novamente.' });
    return out({ ok:false, message:'Erro: ' + (err && err.message ? err.message : err) });
  } finally {
    try { lock.releaseLock(); } catch (_) {}
  }
}

function out(o) {
  return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON);
}

/* ===================== AUTH ===================== */
const norm = s => String(s || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'').trim();

function apiLogin(user, pass) {
  const u = USERS[norm(user)];
  if (!u || !u.senha || u.senha === 'TROQUE_AQUI' || String(pass) !== u.senha) return { ok:false, message:'Usuário ou senha inválidos.' };
  const token = Utilities.getUuid();
  CacheService.getScriptCache().put('t_' + token, u.nome, 21600);
  return { ok:true, token, displayName:u.nome };
}

function auth(token) {
  const c = CacheService.getScriptCache();
  const u = token && c.get('t_' + token);
  if (!u) throw { expired:true };
  c.put('t_' + token, u, 21600);
  return u;
}

/* ===================== PLANILHA ===================== */
function sh(name) {
  const ss = SpreadsheetApp.openById(SHEET_ID);
  let s = ss.getSheetByName(name);
  if (!s) {
    s = ss.insertSheet(name);
    s.getRange(1, 1, 1, SCHEMA[name].length).setValues([SCHEMA[name]]);
    s.setFrozenRows(1);
  }
  const h = s.getRange(1, 1, 1, Math.max(s.getLastColumn(), 1)).getValues()[0]
             .map(x => String(x).trim().toLowerCase());
  SCHEMA[name].forEach(c => {
    if (h.indexOf(c) < 0) { h.push(c); s.getRange(1, h.length).setValue(c); }
  });
  return { s, h };
}

function num(v) {
  if (typeof v === 'number') return v;
  let s = String(v || '').replace(/[R$\s"]/g, '');
  if (/,\d{1,2}$/.test(s)) s = s.replace(/\./g, '').replace(',', '.');
  const n = Number(s);
  return isFinite(n) ? n : 0;
}
const bool = v => v === true || /^(true|sim|pago|1)$/i.test(String(v).trim());

function cell(col, v) {
  if (v instanceof Date) {
    const f = (col === 'prazo' || col === 'fatura') ? 'yyyy-MM' : 'yyyy-MM-dd';
    return Utilities.formatDate(v, Session.getScriptTimeZone(), f);
  }
  if (col === 'valor' || col === 'atual') return num(v);
  if (col === 'pago') return bool(v);
  return v;
}

function readAll(name) {
  const { s, h } = sh(name);
  const n = s.getLastRow() - 1;
  if (n < 1) return [];
  return s.getRange(2, 1, n, h.length).getValues()
    .map((r, i) => ({ r, row:i + 2 }))
    .filter(x => x.r.some(v => v !== '' && v !== null))
    .map(({ r, row }) => {
      const o = { row };
      h.forEach((c, j) => { if (c) o[c] = cell(c, r[j]); });
      return o;
    });
}

function append(name, objs) {
  if (!objs.length) return;
  const { s, h } = sh(name);
  const r0 = s.getLastRow() + 1;
  h.forEach((c, j) => {
    if (TXT.indexOf(c) >= 0) s.getRange(r0, j + 1, objs.length, 1).setNumberFormat('@');
  });
  s.getRange(r0, 1, objs.length, h.length)
   .setValues(objs.map(o => h.map(c => (o[c] === undefined || o[c] === null) ? '' : o[c])));
}

function chkRow(s, row) {
  row = Number(row);
  if (!(row >= 2 && row <= s.getLastRow())) throw new Error('Linha inválida.');
  return row;
}

/* ===================== CRUD ===================== */
function apiGetData(t) {
  auth(t);
  return {
    ok:true,
    receitas: readAll('Receitas'),
    despesas: readAll('Despesas'),
    metas:    readAll('Metas'),
    cartao:   readAll('Cartao')
  };
}

function apiAddReceita(t, p) {
  const u = auth(t);
  if (!(num(p.valor) > 0) || !p.data) throw new Error('Valor e data obrigatórios.');
  append('Receitas', [{ data:p.data, fonte:String(p.fonte).slice(0,120), valor:num(p.valor), usuario:u }]);
  return { ok:true };
}

function apiAddDespesa(t, p) {
  const u = auth(t);
  if (!(num(p.valor) > 0) || !p.data || !p.descricao) throw new Error('Preencha descrição, valor e data.');
  append('Despesas', [{ data:p.data, categoria:p.categoria, descricao:String(p.descricao).slice(0,120),
                        valor:num(p.valor), pago:false, usuario:u }]);
  return { ok:true };
}

function apiAddMeta(t, p) {
  const u = auth(t);
  if (!p.nome || !(num(p.valor) > 0)) throw new Error('Informe nome e valor.');
  append('Metas', [{ nome:String(p.nome).slice(0,120), valor:num(p.valor), atual:Math.max(0,num(p.atual)), prazo:p.prazo || '', usuario:u }]);
  return { ok:true };
}

function apiTogglePago(t, row) {
  auth(t);
  const { s, h } = sh('Despesas');
  row = chkRow(s, row);
  const r = s.getRange(row, h.indexOf('pago') + 1);
  r.setValue(!bool(r.getValue()));
  return { ok:true };
}

function apiUpdateMeta(t, row, v) {
  auth(t);
  const { s, h } = sh('Metas');
  row = chkRow(s, row);
  s.getRange(row, h.indexOf('atual') + 1).setValue(num(v));
  return { ok:true };
}

function apiUpdateItem(t, tipo, row, p) {
  auth(t);
  const name = TIPO[tipo];
  if (!name) throw new Error('Tipo inválido.');
  const { s, h } = sh(name);
  row = chkRow(s, row);
  Object.keys(p || {}).forEach(k => {
    const c = h.indexOf(k);
    if (c < 0 || ['usuario','hash','row'].indexOf(k) >= 0) return;
    let v = p[k];
    if (k === 'valor' || k === 'atual') v = num(v);
    else if (k === 'pago') v = bool(v);
    else v = String(v).slice(0, 200);
    const r = s.getRange(row, c + 1);
    if (TXT.indexOf(k) >= 0) r.setNumberFormat('@');
    r.setValue(v);
  });
  return { ok:true };
}

function apiDeleteItem(t, tipo, row) {
  auth(t);
  const name = TIPO[tipo];
  if (!name) throw new Error('Tipo inválido.');
  const { s } = sh(name);
  s.deleteRow(chkRow(s, row));
  return { ok:true };
}

/* ===================== CARTÃO ===================== */
function apiImportCartao(t, items) {
  const u = auth(t);
  if (!Array.isArray(items) || !items.length) throw new Error('Nenhuma transação enviada.');
  const existentes = new Set(readAll('Cartao').map(x => String(x.hash)));
  const novos = [];
  let ignorados = 0;
  items.forEach(i => {
    const titular = TITULARES.indexOf(i.titular) >= 0 ? i.titular : null;
    const valor = Math.round(num(i.valor) * 100) / 100;
    if (!titular || !i.data || !(valor > 0)) { ignorados++; return; }
    const desc = String(i.descricao || '').slice(0, 150);
    const hash = [titular, i.data, desc, valor.toFixed(2), i.seq || 1].join('|');
    if (existentes.has(hash)) { ignorados++; return; }
    existentes.add(hash);
    novos.push({ data:i.data, descricao:desc, valor, categoria:i.categoria || 'Outros',
                 titular, fatura:i.fatura || String(i.data).slice(0,7), hash, usuario:u });
  });
  append('Cartao', novos);
  return { ok:true, inseridos:novos.length, ignorados };
}

const budgetKey = value => String(value ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').trim().toLowerCase();
const reserveLabel = value => /^(?:(?:aporte|resgate|saldo|transferencia)(?:\s+(?:da|de|para|em))?\s+)?(?:caixinha|poupanca|reserva)(?:\b|$)/.test(budgetKey(value));
function parseBudget(rows, year, monthOf, amount) {
  let columns;
  let section = '';
  let category = '';
  const lines = [];
  for (const row of rows) {
    if (!columns) {
      const months = Array.from({ length:12 }, (_, i) => row.findIndex(cell => monthOf(cell) === i));
      if (months.every(i => i >= 0)) columns = months;
      continue;
    }
    const item = String(row[0] ?? '').trim();
    const label = budgetKey(item);
    if (/^receitas(?:\s|$)/.test(label)) { section = 'receita'; category = 'Receitas'; continue; }
    if (label === 'saldo em contas') { section = 'saldo'; continue; }
    if (label === 'despesas' || /^total receitas/.test(label)) { section = 'despesa'; category = 'Despesas'; continue; }
    if (!item || !section || section === 'saldo' || /^total |^resultado|^categorias e contas/.test(label)) continue;
    if (year === 2027 && !String(row[1] ?? '').trim() && columns.every(i => row[i] == null || row[i] === '')) {
      category = item;
      continue;
    }
    if (reserveLabel(item)) continue;
    lines.push({ item, categoria:category, receita:section === 'receita', meses:columns.map(i => amount(row[i]) || 0) });
  }
  return lines;
}

const PLAN_PROPERTY = 'financeiro_plano_importado_v1';

function apiSavePlano(token, data) {
  auth(token);
  const { p2027, dez2026 } = data || {};
  const named = p => p && typeof p.item === 'string' && p.item.trim() &&
    p.item.length <= 150 && typeof p.receita === 'boolean';
  const valid2027 = p => named(p) && typeof p.categoria === 'string' && p.categoria.length <= 150 &&
    Array.isArray(p.meses) && p.meses.length === 12 && p.meses.every(Number.isFinite);
  if (!Array.isArray(p2027) || !p2027.every(valid2027) ||
      !p2027.some(p => p.receita) || !p2027.some(p => !p.receita) ||
      !Array.isArray(dez2026) || !dez2026.every(p => named(p) && Number.isFinite(p.valor))) {
    throw new Error('Plano inválido. Confira o arquivo Excel.');
  }
  const plan = { p2027, dez2026 };
  const encoded = JSON.stringify(plan);
  if (Utilities.newBlob(encoded).getBytes().length > 8500) throw new Error('O plano excede o limite deste projeto.');
  PropertiesService.getScriptProperties().setProperty(PLAN_PROPERTY, encoded);
  return { ok:true, ...plan };
}

function apiGetPlano(token) {
  auth(token);
  const saved = PropertiesService.getScriptProperties().getProperty(PLAN_PROPERTY);
  if (saved) return { ok:true, ...JSON.parse(saved) };
  if (PLANO_ID === 'CONFIGURE_AQUI') return { ok:true, p2027:[], dez2026:[] };
  const sheets = SpreadsheetApp.openById(PLANO_ID).getSheets();
  const months = ['jan','fev','mar','abr','mai','jun','jul','ago','set','out','nov','dez'];
  const monthOf = cell => cell instanceof Date ? cell.getMonth() : months.indexOf(budgetKey(cell).slice(0,3));
  const read = year => {
    const sheet = sheets.find(s => budgetKey(s.getName()) === 'contas ' + year);
    return sheet ? parseBudget(sheet.getDataRange().getValues(),year,monthOf,num) : [];
  };
  return {
    ok:true,
    dez2026:read(2026).map(p => ({ item:p.item, receita:p.receita, valor:p.meses[11] })).filter(p => p.valor),
    p2027:read(2027)
  };
}
