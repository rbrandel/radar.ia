import { supabase } from './supabase';
import { loadFamily, familyAction, cardKind, cents, makePlanRows } from './family-data.js';
import { MONTHS_PT, budgetMonthKey, budgetTemplate, readBudgetTemplate, previewBudgetDraft } from './budget-workbook.js';

import { monthOffset, upcomingBills, budgetSuggestions, educationSteps, savingsSimulation } from './insights.js';
import { readPreferences, writePreferences, readRemovalRequest, setRemovalRequest, acceptInvite, inviteLink, exportFamily } from './self-service.js';

const appUrl = new URL(window.location.href);
const recoverLink = appUrl.searchParams.get('flow') === 'recover';
const inviteToken = new URLSearchParams(appUrl.hash.slice(1)).get('convite');
let pendingInvite = /^[0-9a-f-]{36}$/i.test(inviteToken || '') ? inviteToken : null;
if (inviteToken) history.replaceState(null,'',appUrl.pathname + appUrl.search);
let activeUser = null;
let profile = null;
let removalRequested = false;
let removalLoaded = false;
let requestVersion = 0;
let saving = false;
let plannedLaunch = null;
let budgetYear = Math.max(2027,Number(hojeLocal().slice(0,4)));
let STATE = { receitas:[], despesas:[], metas:[], cartao:[], plano:null };
const $ = id => document.getElementById(id);
const MESES = ['Jan','Fev','Mar','Abr','Mai','Jun','Jul','Ago','Set','Out','Nov','Dez'];
let TIT = {};

/* ================= SERVIDOR ================= */
/* ================= UTILS ================= */
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const fmtMoney = v => 'R$ ' + (Number(v)||0).toLocaleString('pt-BR',{minimumFractionDigits:2,maximumFractionDigits:2});
function hojeLocal(){
  return new Intl.DateTimeFormat('sv-SE',{timeZone:'America/Sao_Paulo',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date());
}
const mesLocal = () => hojeLocal().slice(0,7);
function formatDate(iso){
  if(!iso) return '-';
  const [y,m,d] = String(iso).split('-');
  return d ? `${d}/${m}/${y}` : (m ? `${m}/${y}` : iso);
}
const N = s => String(s||'').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/[^a-z]/g,'');
const byDateDesc = (a,b) => String(b.data||'').localeCompare(String(a.data||'')) || String(b.row).localeCompare(String(a.row));
const sumBy = (arr,key) => { const o=Object.create(null); arr.forEach(t=>{const k=typeof key==='function'?key(t):t[key]; o[k]=(o[k]||0)+Number(t.valor||0);}); return Object.entries(o).sort((a,b)=>b[1]-a[1]); };
const acts = (t,row) => `<button class="btn-mini" data-edit="${t}" data-row="${row}" title="Editar">✏️</button> <button class="btn-mini" data-del="${t}" data-row="${row}" title="Excluir">🗑</button>`;
const kpi = (l,v,sub='',cor='') => `<div class="kpi"><div class="glow"></div><div class="lbl">${l}</div><div class="val" style="${cor?'color:'+cor:''}">${v}</div>${sub?`<div style="font-size:12px;color:var(--text2);margin-top:4px">${sub}</div>`:''}</div>`;
const tbl = (head,rows,empty) => `<thead><tr>${head.map(h=>`<th scope="col">${h}</th>`).join('')}</tr></thead><tbody>${rows.join('')||`<tr><td colspan="${head.length}" style="color:var(--text2)">${empty||'Sem dados.'}</td></tr>`}</tbody>`;
const tag = t => t ? `<span class="tag ${esc(t)}">${esc(TIT[t]||t)}</span>` : '<span style="color:var(--muted)">—</span>';

function showMsg(type, text, autoHide){
  $('globalMsg').innerHTML = `<div class="msg ${type}">${esc(text)}</div>`;
  if (autoHide) setTimeout(clearMsg, 3500);
}
function clearMsg(){ $('globalMsg').innerHTML = ''; }
window.addEventListener('unhandledrejection', e => {
  const m = e.reason?.message || e.reason?.toString?.() || 'Erro inesperado';
  if (!$('appScreen').classList.contains('hide')) showMsg('error', m);
});

async function withBtn(btn, fn){ btn.disabled = true; try { await fn(); } catch(e){ showMsg('error', e.message); } finally { btn.disabled = false; } }

/* ================= LOGIN ================= */
async function doLogin(){
  if (!supabase) return;
  const email = $('loginUser').value.trim(), password = $('loginPass').value;
  const err = $('loginErr');
  err.style.display = 'none';
  if (!email || !password) {
    err.textContent = 'Informe e-mail e senha.';
    err.style.display = 'block';
    return;
  }
  $('btnLogin').disabled = true;
  try {
    const { error } = await supabase.auth.signInWithPassword({email,password});
    if (error) throw error;
    $('loginPass').value = '';
  } catch {
    err.textContent = 'Não foi possível entrar. Confira suas credenciais.';
    err.style.display = 'block';
  } finally { $('btnLogin').disabled = false; }
}

async function updateSession(user){
  if ((user?.id ?? null) === activeUser) return;
  activeUser = user?.id ?? null;
  clearPersonalPanels();
  requestVersion++;
  clearPlannedLaunch();
  $('budgetDialog').close();
  clearBudgetReview();
  clearSuggestions();
  $('budgetCreateForm').reset();
  STATE = { receitas:[], despesas:[], metas:[], cartao:[], plano:null };
  TIT = {};
  $('modal').classList.add('hide');
  $('modalBody').replaceChildren();
  $('contaForm').reset();
  $('recNatureza').value = '';
  EDIT = null;
  for (const input of document.querySelectorAll('#appScreen input:not([type=checkbox])')) input.value = '';
  $('budgetYear').value = String(budgetYear);
  $('reserveSimulation').reset();
  for (const node of document.querySelectorAll('#appScreen tbody, #familia, #recConta, #despConta, #metaConta, #transferOrigem, #transferDestino, #cardTitular, #cardView, #upcomingBills, #categoryLimits, #expenseChart, #forecastNote, #forecastChart, #kpiRow, #cashNote, #budgetMonthSummary, #despResumo, #budgetIncomeTotal, #budgetExpenseTotal, #metasList, #cardMilestones, #budgetTips, #dezKpi, #p27Kpi, #cardKpi, #cardTips, #achvList')) {
    node.replaceChildren();
  }
  $('appScreen').classList.toggle('hide',!user);
  $('loginScreen').classList.toggle('hide',!!user);
  $('familia').replaceChildren();
  clearMsg();
  if (!user) return;
  $('userGreeting').textContent = user.email || '';
  let joined = null;
  let inviteNotice = '';
  if (pendingInvite) {
    const token = pendingInvite;
    pendingInvite = null;
    try {
      joined = await acceptInvite(supabase,token);
      inviteNotice = 'Convite aceito. Você já pode acessar a família.';
    } catch {
      inviteNotice = 'Não foi possível aceitar o convite. Confira o e-mail confirmado ou peça um novo link.';
    }
  }
  if (activeUser !== user.id) return;
  void loadRemoval(user.id);
  const result = await supabase.from('households').select('id,name').order('name');
  if (activeUser !== user.id) return;
  if (result.error || !result.data.length) {
    showMsg('error', result.error ? 'Falha ao consultar famílias.' : inviteNotice || 'Seu acesso ainda não está vinculado a uma família.');
    return;
  }
  for (const family of result.data) $('familia').add(new Option(family.name,family.id));
  $('familia').value = joined || result.data[0].id;
  await initApp();
  if (inviteNotice && activeUser === user.id) showMsg(joined ? 'success' : 'error',inviteNotice);
}

$('btnLogin').addEventListener('click', doLogin);
['loginUser','loginPass'].forEach(id => $(id).addEventListener('keydown', e => { if (e.key === 'Enter') doLogin(); }));
$('btnLogout').addEventListener('click', e => withBtn(e.currentTarget, async () => {
  const {error} = await supabase.auth.signOut({scope:'local'});
  if (error) throw new Error('Não foi possível sair. Tente novamente.');
}));
$('btnRefresh').addEventListener('click', () => loadAll());
$('familia').addEventListener('change', () => {
  clearFamilyPreferences();
  $('taskTable').replaceChildren();
  $('modal').classList.add('hide');
  clearPlannedLaunch();
  $('budgetDialog').close();
  clearBudgetReview();
  clearSuggestions();
  $('budgetCreateForm').reset();
  STATE = { receitas:[], despesas:[], metas:[], cartao:[], plano:null };
  TIT = {};
  renderAccounts([]);
  renderAll();
  void loadAll();
});

/* ================= TABS ================= */
document.querySelectorAll('.tab').forEach(tab => {
  tab.addEventListener('click', () => {
    document.querySelectorAll('.tab').forEach(t => { t.classList.remove('active'); t.removeAttribute('aria-current'); });
    tab.classList.add('active');
    tab.setAttribute('aria-current','page');
    document.querySelectorAll('section[id^="tab-"]').forEach(s => s.classList.add('hide'));
    $('tab-' + tab.dataset.tab).classList.remove('hide');
  });
});

/* ================= DADOS ================= */
function initApp(){
  $('recData').value = hojeLocal();
  $('despData').value = hojeLocal();
  $('mesFiltro').value = mesLocal();
  updateMesLabel();
  $('transferData').value = hojeLocal();
  $('taskMonth').value = mesLocal();
  $('taskForm').elements.due_date.value = hojeLocal();
  return loadAll();
}
function updateMesLabel(){
  $('despMesFiltro').value = $('mesFiltro').value;
  const [y,m] = $('mesFiltro').value.split('-');
  $('mesAtualLabel').textContent = new Date(y, m-1, 1).toLocaleDateString('pt-BR',{month:'long',year:'numeric'});
}
$('mesFiltro').addEventListener('change', () => { if (!$('mesFiltro').value) return; updateMesLabel(); renderAll(); });
$('despMesFiltro').addEventListener('change', () => {
  if (!$('despMesFiltro').value) return;
  $('mesFiltro').value = $('despMesFiltro').value;
  updateMesLabel();
  renderAll();
});
$('despVerCartoes').addEventListener('click', () => document.querySelector('[data-tab="cartao"]').click());
$('cardView').addEventListener('change', () => renderCartao());

function fillAccounts(id, accounts, placeholder) {
  const select = $(id);
  const selected = select.value;
  select.replaceChildren(new Option(placeholder,''));
  for (const account of accounts) select.add(new Option(account.name,account.id));
  if (accounts.some(a => a.id === selected)) select.value = selected;
  else if (accounts.length === 1 && id !== 'cardView') select.value = accounts[0].id;
}

function renderAccounts(accounts){
  const regular = accounts.filter(a => a.kind !== 'card');
  const cards = accounts.filter(a => a.kind === 'card');
  TIT = Object.fromEntries(cards.map(a => [a.id,a.name]));
  for (const id of ['recConta','despConta','transferOrigem','transferDestino','metaConta']) {
    fillAccounts(id,regular,'Selecione uma conta');
  }
  fillAccounts('cardTitular', cards, 'Selecione um cartão');
  fillAccounts('cardView', cards, 'Todos os cartões');
  const types = {bank:'Banco',cash:'Dinheiro',card:'Cartão',reserve:'Reserva'};
  $('contasTable').innerHTML = tbl(['Conta','Tipo',''],accounts.map(a =>
    `<tr><td>${esc(a.name)}</td><td>${types[a.kind]}</td><td><button class="btn-mini" data-account="${a.id}">Renomear</button> <button class="btn-mini" data-remove-account="${a.id}">Excluir</button></td></tr>`));
  $('transferTable').innerHTML = tbl(['Data','Descrição','Origem','Destino','Valor',''],
    (STATE.transferencias || []).slice().sort(byDateDesc).map(t =>
      `<tr><td>${formatDate(t.data)}</td><td>${esc(t.descricao)}</td><td>${esc(t.conta)}</td><td>${esc(t.destino)}</td><td>${fmtMoney(t.valor)}</td><td><button class="btn-mini" data-del="transferencia" data-row="${t.row}">Excluir</button></td></tr>`));
}

async function loadAll(silent){
  const version = ++requestVersion;
  const family = $('familia').value;
  if (!family || !activeUser) return false;
  if (!silent) showMsg('loading','Carregando dados…');
  try {
    const state = await loadFamily(supabase,family);
    if (version !== requestVersion) return false;
    STATE = state;
    renderAccounts(state.accounts);
    $('lastSync').textContent = new Date().toLocaleTimeString('pt-BR');
    clearMsg();
    renderAll();
    void loadTasks();
    void loadProfile(family,activeUser);
    return true;
  } catch(e) {
    if (version === requestVersion) showMsg('error', 'Falha ao carregar os dados da família.');
    return false;
  }
}

/* ================= RENDER PRINCIPAL ================= */
function renderAll(){
  const mk = $('mesFiltro').value || mesLocal();
  const entries = STATE.receitas.filter(r => String(r.data).slice(0,7) === mk);
  const recMes = entries.filter(isReceivedIncome);
  const opening = sum(entries.filter(r => r.categoria === 'Saldo inicial disponível').map(r => r.valor));
  const reserved = sum(entries.filter(isReservedIncome).map(r => r.valor));
  const despMes = STATE.despesas.filter(d => String(d.data).slice(0,7) === mk);
  const totalRec  = recMes.reduce((s,r) => s + Number(r.valor||0), 0);
  const cardMes = STATE.cartao.filter(t => t.tipo !== 'statement_payment' && fat(t) === mk);
  const totalManual = sum(despMes.map(d => d.valor));
  const totalCartao = sum(cardMes.map(t => t.valor));
  const totalDesp = totalManual + totalCartao;
  const paidManual = sum(despMes.filter(d => d.pago).map(d => d.valor));
  const paidCard = sum(cardMes.filter(t => t.faturaPaga).map(t => t.valor));
  const paid = paidManual + paidCard;
  const pending = totalDesp - paid;
  const saldo = totalRec + opening - paid;
  const projected = totalRec + opening - totalDesp;

  $('kpiRow').innerHTML =
      kpi('Recebido no mês', fmtMoney(totalRec), opening ? 'Saldo inicial: ' + fmtMoney(opening) : '')
    + kpi('Despesas do mês', fmtMoney(totalDesp), `Manuais: ${fmtMoney(totalManual)} · Cartões: ${fmtMoney(totalCartao)}`)
    + kpi('Despesas pagas', fmtMoney(paid), 'A pagar: ' + fmtMoney(pending))
    + kpi('Saldo após pagamentos', fmtMoney(saldo), 'Se pagar tudo: ' + fmtMoney(projected),
      saldo >= 0 ? 'var(--green)' : 'var(--red)');
  $('cashNote').textContent = reserved
    ? `Total informado em Receitas: ${fmtMoney(totalRec + opening + reserved)}. Desse valor, ${fmtMoney(reserved)} estão identificados como reserva, fora do saldo disponível.`
    : '';

  $('catTable').innerHTML = tbl(['Categoria','Gasto','% da Renda',''],
    sumBy([...despMes,...cardMes],'categoria').map(([c,v]) => {
      const pct = totalRec ? v/totalRec*100 : 0;
      return `<tr><td>${esc(c)}</td><td>${fmtMoney(v)}</td><td>${pct.toFixed(1)}%</td>
        <td style="width:120px"><div class="pbar-track"><div class="pbar-fill ${pct>30?'danger':''}" style="width:${Math.min(pct*2,100)}%"></div></div></td></tr>`;
    }), 'Nenhuma despesa neste mês.');

  $('receitasTable').innerHTML = tbl(['Data','Fonte','Valor','Conta',''],
    STATE.receitas.slice().sort(byDateDesc).map(r =>
      `<tr><td>${formatDate(r.data)}</td><td>${esc(r.fonte)}${isReservedIncome(r) ? ' · Reserva' : r.categoria === 'Saldo inicial disponível' ? ' · Saldo inicial' : ''}</td><td>${fmtMoney(r.valor)}</td>
       <td style="color:var(--text2)">${esc(r.conta)}</td><td style="white-space:nowrap">${acts('receita',r.row)}</td></tr>`),
    'Nenhuma receita registrada.');

  $('despResumo').innerHTML = kpi('Despesas manuais', fmtMoney(totalManual), 'A pagar: ' + fmtMoney(totalManual - paidManual))
    + kpi('Faturas líquidas', fmtMoney(totalCartao), 'Pagas: ' + fmtMoney(paidCard)) + kpi('Total do mês', fmtMoney(totalDesp), 'A pagar: ' + fmtMoney(pending));
  const bills = summarizeStatements(STATE.cartao.filter(t => fat(t) === mk));
  $('despFaturas').innerHTML = tbl(['Cartão','Vencimento','Compras','Créditos','Total líquido','Pagamento'],
    bills.filter(g => g.compras || g.creditos).map(g =>
      `<tr><td data-label="Cartão">${tag(g.titular)}</td><td data-label="Vencimento">${formatDate(g.vencimento)}</td>
        <td data-label="Compras">${fmtMoney(g.compras)}</td><td data-label="Créditos">${fmtMoney(g.creditos)}</td>
        <td data-label="Total líquido">${fmtMoney(g.compras-g.creditos)}</td><td>${statementStatus(g)}</td></tr>`),
    'Nenhuma fatura com gastos neste mês.');

  $('despesasTable').innerHTML = tbl(['Data','Categoria','Descrição','Valor','Status','Conta',''],
    STATE.despesas.slice().sort(byDateDesc).map(d =>
      `<tr><td>${formatDate(d.data)}</td><td>${esc(d.categoria)}</td><td>${esc(d.descricao)}</td><td>${fmtMoney(d.valor)}</td>
       <td><button type="button" class="pill ${d.pago?'ok':'no'}" data-row="${d.row}">${d.pago?'Pago · desfazer':'Marcar como pago'}</button></td>
       <td style="color:var(--text2)">${esc(d.conta)}</td><td style="white-space:nowrap">${acts('despesa',d.row)}</td></tr>`),
    'Nenhuma despesa registrada.');

  renderGamification(saldo, recMes, despMes);
  renderMetas();
  renderCartao();
  renderPlano();
  renderBudget();
  renderInsights(mk,{ income:totalRec, expense:totalDesp, card:totalCartao, paid });
  renderProfileTips();
}

/* ================= GAMIFICAÇÃO ================= */
function renderGamification(saldo, recMes, despMes){
  const totalLanc = STATE.receitas.length + STATE.despesas.length;
  const metasBatidas = STATE.metas.filter(m => Number(m.valor) > 0 && Number(m.atual) >= Number(m.valor)).length;
  const meses = {};
  STATE.receitas.filter(isReceivedIncome).forEach(r => { const k=String(r.data).slice(0,7); meses[k]=(meses[k]||0)+Number(r.valor||0); });
  STATE.despesas.forEach(d => { const k=String(d.data).slice(0,7); meses[k]=(meses[k]||0)-Number(d.valor||0); });
  const mesesAzul = Object.entries(meses).filter(([k,v]) => k < mesLocal() && v > 0).length;
  const points = totalLanc*2 + mesesAzul*50 + metasBatidas*100 + (saldo>0 ? 25 : 0);

  const levels = [
    {min:0,    title:'Organizando a Casa',      desc:'Continue registrando para subir de nível'},
    {min:100,  title:'No Controle',             desc:'Vocês já têm visibilidade dos gastos'},
    {min:250,  title:'Equilíbrio Financeiro',   desc:'Mês no azul é cada vez mais comum'},
    {min:500,  title:'Construtores de Reserva', desc:'Hora de pensar em investir o excedente'},
    {min:1000, title:'Mestres do Orçamento',    desc:'Nível máximo — parabéns pela consistência!'}
  ];
  let idx = 0; levels.forEach((l,i) => { if (points >= l.min) idx = i; });
  const lv = levels[idx], next = levels[idx+1];
  $('levelNum').textContent = idx+1;
  $('levelTitle').textContent = lv.title;
  $('levelDesc').textContent = next ? `${lv.desc} · faltam ${next.min-points} pts` : lv.desc;
  $('levelBar').style.width = (next ? (points-lv.min)/(next.min-lv.min)*100 : 100) + '%';
  $('pointsVal').textContent = points;

  const quem = new Set([...recMes, ...despMes].map(x => String(x.usuario||'').toLowerCase()).filter(Boolean));
  const tits = new Set(STATE.cartao.map(t => t.titular).filter(Boolean));
  const achv = [
    {ico:'📝', t:'Primeiro Registro', d:'Registrou a primeira movimentação',   u: totalLanc>0},
    {ico:'💚', t:'Mês no Azul',       d:'Fechou um mês com saldo positivo',    u: mesesAzul>0 || saldo>0},
    {ico:'🔥', t:'Hábito Formado',    d:'10+ lançamentos registrados',         u: totalLanc>=10},
    {ico:'🎯', t:'Primeira Meta',     d:'Criou sua primeira meta',             u: STATE.metas.length>0},
    {ico:'🏆', t:'Meta Batida',       d:'Concluiu uma meta financeira',        u: metasBatidas>0},
    {ico:'🤝', t:'Time Alinhado',     d:'Os dois lançaram dados no mesmo mês', u: quem.size>=2},
    {ico:'💳', t:'Raio-X do Cartão',  d:'Importou faturas do cartão',          u: STATE.cartao.length>0},
    {ico:'👫', t:'Dois Cartões',      d:'Importou faturas dos dois titulares', u: tits.size>=2}
  ];
  $('achvList').innerHTML = achv.map(a => `
    <div class="achv ${a.u?'unlocked':''}"><div class="ico">${a.ico}</div>
      <div><div class="t">${a.t}</div><div class="d">${a.d}</div></div></div>`).join('');
}

/* ================= METAS ================= */
function renderMetas(){
  $('metasList').innerHTML = STATE.metas.map(m => {
    const val = Number(m.valor)||0, at = Number(m.atual)||0;
    const pct = val ? Math.min(at/val*100, 100) : 0;
    return `<div class="card">
      <div style="display:flex;justify-content:space-between;align-items:baseline;gap:10px;">
        <div style="font-weight:700;">${esc(m.nome)}${reserveLabel(m.nome) ? ' · Reserva de segurança' : ''} ${pct>=100?'🏆':''}</div>
        <div style="font-family:var(--font-mono);color:var(--accent);">${pct.toFixed(0)}%</div>
      </div>
      <div style="font-size:12px;color:var(--text2);margin-top:4px;">${fmtMoney(at)} de ${fmtMoney(val)} · prazo ${formatDate(m.prazo)}</div>
      <div class="pbar-track"><div class="pbar-fill" style="width:${pct}%"></div></div>
      <div class="metaEdit">
        <input type="number" step="0.01" min="0" placeholder="Novo valor atual" id="metaAt-${m.row}">
        <button class="btn-mini" data-meta="${m.row}">Atualizar</button>
        ${acts('meta',m.row)}
      </div>
    </div>`;
  }).join('') || '<div style="color:var(--text2)">Nenhuma meta criada ainda.</div>';
}

/* ================= SALVAR (genérico) ================= */
async function salvar(fn, args, okMsg, onOk){
  const family = $('familia').value;
  if (saving || !family || !activeUser) return false;
  saving = true;
  $('familia').disabled = true;
  showMsg('loading','Salvando…');
  try {
    const card = fn === 'apiUpdateItem' && args[0] === 'cartao'
      ? STATE.cartao.find(t => t.row === args[1]) : null;
    const r = await familyAction(supabase,family,fn,args,{goalAccount:$('metaConta').value, card});
    if (activeUser && $('familia').value === family) {
      const synced = await loadAll(true);
      if (synced) showMsg('success',(onOk && onOk(r)) || okMsg,true);
      else showMsg('error','Alteração salva. Atualize para ver o resultado.');
    }
    return true;
  } catch(e) {
    if (activeUser && $('familia').value === family) {
      showMsg('error',e.code === '23505' ? 'Este valor do plano já foi lançado. Confira na lista do mês.' : e.code === '23503' ? 'Esta conta tem registros vinculados ou o vínculo selecionado é inválido.' : e.message);
    }
    return false;
  } finally {
    saving = false;
    $('familia').disabled = false;
  }
}

$('contaForm').addEventListener('submit', async e => {
  e.preventDefault();
  const form = e.currentTarget;
  const values = Object.fromEntries(new FormData(form));
  values.nome = values.nome.trim();
  if (!values.nome) return showMsg('error','Informe o nome da conta.');
  if (!values.tipo) return showMsg('error','Selecione o tipo da conta.');
  if (await salvar('apiAddConta',[values],'Conta cadastrada.')) form.reset();
});
$('transferForm').addEventListener('submit', async e => {
  e.preventDefault();
  const form = e.currentTarget;
  const values = Object.fromEntries(new FormData(form));
  values.descricao = values.descricao.trim();
  if (values.conta === values.destino || !values.descricao) return showMsg('error','Selecione contas diferentes e informe a descrição.');
  if (await salvar('apiAddTransferencia',[values],'Transferência registrada.')) {
    form.elements.valor.value = '';
    form.elements.descricao.value = '';
  }
});
$('contasTable').addEventListener('click', e => {
  const button = e.target.closest('button');
  if (!button) return;
  const account = STATE.accounts?.find(a => a.id === (button.dataset.account || button.dataset.removeAccount));
  if (!account) return;
  if (button.dataset.account) {
    const name = prompt('Novo nome da conta',account.name)?.trim();
    if (name) void salvar('apiEditConta',[account.id,name],'Conta renomeada.');
  } else if (confirm('Excluir esta conta?')) void salvar('apiDeleteConta',[account.id],'Conta excluída.');
});

$('btnAddReceita').addEventListener('click', e => withBtn(e.currentTarget, async () => {
  const fonte = $('recFonte').value.trim(), valor = $('recValor').value, data = $('recData').value;
  if (!fonte || !(Number(valor) > 0) || !data) return showMsg('error','Informe fonte, valor e data.');
  await salvar('apiAddReceita', [{fonte, valor, data, conta:$('recConta').value, categoria:$('recNatureza').value || 'Receita recebida', origem:launchKey('income')}], 'Receita adicionada!', () => { $('recValor').value=''; clearPlannedLaunch(); });
}));

$('btnAddDespesa').addEventListener('click', e => withBtn(e.currentTarget, async () => {
  const categoria = $('despCategoria').value, descricao = $('despDesc').value.trim();
  const valor = $('despValor').value, data = $('despData').value;
  if (!descricao || !(Number(valor) > 0) || !data) return showMsg('error','Preencha descrição, valor e data.');
  await salvar('apiAddDespesa', [{categoria, descricao, valor, data, conta:$('despConta').value, origem:launchKey('expense')}], 'Despesa adicionada!',
    () => { $('despDesc').value=''; $('despValor').value=''; clearPlannedLaunch(); });
}));

$('btnAddMeta').addEventListener('click', e => withBtn(e.currentTarget, async () => {
  const nome = $('metaNome').value.trim(), valor = $('metaValor').value, prazo = $('metaPrazo').value;
  if (!nome || !(Number(valor) > 0)) return showMsg('error','Informe nome e valor da meta.');
  await salvar('apiAddMeta', [{nome, valor, prazo, atual:$('metaInicial').value}], 'Meta criada!',
    () => { $('metaNome').value=''; $('metaValor').value=''; $('metaPrazo').value=''; $('metaInicial').value='0'; });
}));

$('despesasTable').addEventListener('click', e => {
  const pill = e.target.closest('.pill[data-row]');
  if (!pill) return;
  const item = STATE.despesas.find(d => d.row === pill.dataset.row);
  if (!item) return;
  salvar('apiTogglePago', [item.row,!item.pago], 'Status atualizado!');
});

$('metasList').addEventListener('click', e => {
  const btn = e.target.closest('button[data-meta]');
  if (!btn) return;
  const row = btn.dataset.meta, v = $('metaAt-' + row).value;
  if (v === '' || Number(v) < 0) return showMsg('error','Informe um valor válido.');
  salvar('apiUpdateMeta', [row, v], 'Meta atualizada!');
});

/* ================= EDITAR / EXCLUIR ================= */
const CATS = [...document.querySelectorAll('#despCategoria option')].map(o=>o.value);
const LIST = { receita:'receitas', despesa:'despesas', meta:'metas', cartao:'cartao' };
const FORM = {
  receita:[['data','Data','date'],['fonte','Fonte','text'],['categoria','Tipo de entrada','rec-kind'],['valor','Valor (R$)','number']],
  despesa:[['data','Data','date'],['categoria','Categoria','cat'],['descricao','Descrição','text'],['valor','Valor (R$)','number'],['pago','Status','bool']],
  meta:   [['nome','Nome','text'],['valor','Valor meta','number'],['atual','Valor atual','number'],['prazo','Prazo','month']],
  cartao: [['data','Data','date'],['descricao','Descrição','text'],['valor','Valor (R$)','number'],['categoria','Categoria','cat'],['titular','Titular','tit'],['vencimento','Vencimento','date']]
};
let EDIT = null;

document.addEventListener('click', e => {
  const ed = e.target.closest('[data-edit]'), dl = e.target.closest('[data-del]');
  if (ed) openEdit(ed.dataset.edit, ed.dataset.row);
  if (dl && confirm('Excluir este item definitivamente?'))
    salvar('apiDeleteItem', [dl.dataset.del, dl.dataset.row], 'Item excluído!');
});

function openEdit(tipo, row){
  const found = STATE[LIST[tipo]].find(x => x.row === row); if (!found) return;
  const it = tipo === 'cartao' ? {...found,valor:Math.abs(found.valor)} : found;
  EDIT = { tipo, row };
  $('modalBody').innerHTML = FORM[tipo].map(([k,l,t]) => {
    if (t==='rec-kind') {
      const types = ['Receita recebida','Saldo inicial disponível','Valor já guardado em reserva'];
      const current = isReservedIncome(it) ? types[2] : it.categoria === types[1] ? types[1] : types[0];
      return `<label>${l}</label><select data-k="${k}">${types.map(type =>
        `<option ${type === current ? 'selected' : ''}>${type}</option>`).join('')}</select>`;
    }
    if (t==='cat') {
      const opts = CATS.includes(it[k]) ? CATS : [it[k], ...CATS];
      return `<label>${l}</label><select data-k="${k}">${opts.map(c=>`<option ${c===it[k]?'selected':''}>${esc(c)}</option>`).join('')}</select>`;
    }
    if (t==='tit') return `<label>${l}</label><select data-k="${k}">${Object.entries(TIT).map(([v,n])=>`<option value="${v}" ${v===it[k]?'selected':''}>${esc(n)}</option>`).join('')}</select>`;
    if (t==='bool') return `<label>${l}</label><select data-k="${k}"><option value="false">Pendente</option><option value="true" ${it[k]?'selected':''}>Pago</option></select>`;
    return `<label>${l}</label><input data-k="${k}" type="${t}" ${t==='number'?'step="0.01"':''} value="${esc(it[k])}">`;
  }).join('');
  $('modal').classList.remove('hide');
}
$('modalCancel').onclick = () => $('modal').classList.add('hide');
$('modalSave').onclick = () => {
  const p = {};
  $('modalBody').querySelectorAll('[data-k]').forEach(i => p[i.dataset.k] = i.value==='true' ? true : i.value==='false' ? false : i.value);
  $('modal').classList.add('hide');
  salvar('apiUpdateItem', [EDIT.tipo, EDIT.row, p], 'Item atualizado!');
};

/* ================= IMPORTAÇÃO DE FATURAS ================= */
const RULES = [
  ['Mercado',          /mercado|supermerc|atacad|angeloni|giassi|bistek|komprao|hortifr|padari|acougue|fort atac|peixaria|imperatr/i],
  ['Alimentação Fora', /ifood|ifd\*|restaur|lanch|burger|burguer|pizz|cafe|coffee|kfc|mc ?donald|subway|sushi|rappi|china food|acai|confeitaria|doce|cacau show|pao de queij|eskimo|adoce/i],
  ['Transporte',       /uber|99 ?ride|\b99\b|99app|tembici|posto|combust|shell|ipiranga|estacion|pedagio|sem parar/i],
  ['Saúde',            /farm|drog|raia|panvel|clinic|hospital|labor|odonto|unimed/i],
  ['Assinaturas',      /netflix|spotify|prime|disney|hbo|\bmax\b|globoplay|youtube|apple|icloud|openai|chatgpt|claro|ifood club/i],
  ['Pets',             /pet|dog|cat\b|petiscape|clube hqa/i],
  ['Educação',         /escola|curso|kumon|livr|udemy|alura|paulus|torredepapel/i],
  ['Lazer',            /cinema|ingresso|viagem|hotel|airbnb|booking|show|latam|\bgol\b|azul linhas/i],
  ['Moradia',          /leroy|constru|movei|tok ?stok|casas bahia|magazine|cassol|decorac|castelo interior|casazeult|daiso/i],
  ['Compras',          /shopee|amazon|americanas|netshoes|cosmetique|calcados|acessorios|tudo dez|mundointimo|milium|pico|mix|mlp\*|mp \*/i]
];
const categorizar = d => (RULES.find(([,re]) => re.test(d)) || ['Outros'])[0];

function parseDate(s){
  s = String(s||'').trim(); let m;
  if (m = s.match(/^(\d{4})-(\d{2})-(\d{2})/)) return `${m[1]}-${m[2]}-${m[3]}`;
  if (m = s.match(/^(\d{2})\/(\d{2})\/(\d{4})/)) return `${m[3]}-${m[2]}-${m[1]}`;
  if (m = s.match(/^(\d{4})(\d{2})(\d{2})/)) return `${m[1]}-${m[2]}-${m[3]}`;
  return null;
}
function parseNum(s){
  s = String(s||'').replace(/[R$\s"]/g,'');
  if (/,\d{1,2}$/.test(s)) s = s.replace(/\./g,'').replace(',','.');
  return Number(s);
}
function parseCSV(txt){
  const lines = txt.replace(/^\uFEFF/,'').split(/\r?\n/).filter(l => l.trim());
  if (!lines.length) return [];
  const sep = (lines[0].match(/;/g)||[]).length > (lines[0].match(/,/g)||[]).length ? ';' : ',';
  const re = new RegExp(sep + '(?=(?:[^"]*"[^"]*")*[^"]*$)');
  const split = l => l.split(re).map(x => x.replace(/^"|"$/g,'').trim());
  const h = split(lines[0]).map(N);
  let iD = h.findIndex(x => /^(date|data)/.test(x));
  let iT = h.findIndex(x => /title|descri|estabelec|historico|lancamento/.test(x));
  let iV = h.findIndex(x => /amount|valor/.test(x));
  const hasHeader = iD >= 0 && iV >= 0;
  if (!hasHeader) { iD = 0; iT = 1; iV = -1; }
  if (iT < 0) iT = 1;
  return lines.slice(hasHeader ? 1 : 0).map(l => {
    const c = split(l);
    const d = parseDate(c[iD]), v = parseNum(c[iV < 0 ? c.length-1 : iV]), desc = c[iT];
    return d && desc && isFinite(v) ? { data:d, descricao:desc, valor:v } : null;
  }).filter(Boolean);
}
function parseOFX(txt){
  return [...txt.matchAll(/<STMTTRN>([\s\S]*?)<\/STMTTRN>/gi)].map(m => {
    const g = t => ((m[1].match(new RegExp('<'+t+'>([^<\\r\\n]+)','i'))||[])[1]||'').trim();
    return { data:parseDate(g('DTPOSTED')), descricao:g('MEMO')||g('NAME'), valor:-parseNum(g('TRNAMT')) };
  }).filter(x => x.data);
}
$('btnImport').addEventListener('click', e => withBtn(e.currentTarget, async () => {
  const titular = $('cardTitular').value, files = [...$('cardFile').files];
  if (!titular) return showMsg('error','Selecione o titular do cartão.');
  if (!files.length) return showMsg('error','Selecione os arquivos da fatura.');

  const family = $('familia').value;
  const items = [];
  for (const f of files) {
    const t = await f.text();
    const due = f.name.match(/\d{4}-\d{2}-\d{2}/)?.[0] || $('cardDue').value;
    if (!due) throw new Error('Informe o vencimento do arquivo ' + f.name);
    const rows = /<STMTTRN>/i.test(t) ? parseOFX(t) : parseCSV(t);
    const seen = new Map();
    for (const r of rows) {
      if (!Number.isFinite(r.valor) || !r.valor || !r.descricao) continue;
      const key = JSON.stringify([r.data,r.descricao,Math.abs(r.valor),cardKind(r.descricao,r.valor)]);
      const seq = (seen.get(key) || 0) + 1;
      seen.set(key,seq);
      items.push({...r,titular,vencimento:due,seq,categoria:categorizar(r.descricao)});
    }
  }
  if ($('familia').value !== family || !activeUser) return;
  if (!items.length) return showMsg('error','Nenhum movimento reconhecido.');
  const net = items.reduce((sum,t) => sum + (cardKind(t.descricao,t.valor) === 'statement_payment' ? 0 : t.valor),0);
  if (!confirm(`Importar ${items.length} movimentos de ${files.length} arquivo(s) para ${TIT[titular]}? Total líquido antes de pagamentos: ${fmtMoney(net)}.`)) return;
  const saved = await salvar('apiImportCartao',[items],'Faturas importadas.',
    r => `${r.inseridos} novos movimentos · ${r.ignorados} duplicados ignorados`);
  if (saved) {
    $('cardFile').value = '';
    $('cardView').value = titular;
    renderCartao();
  }
}));

/* ================= ANÁLISE DOS CARTÕES ================= */
const fat = t => String(t.fatura || t.data).slice(0,7);
function summarizeStatements(transactions) {
  const groups = new Map();
  for (const t of transactions) {
    const key = t.faturaId || JSON.stringify([t.titular,t.vencimento]);
    const group = groups.get(key) || {id:t.faturaId,paga:t.faturaPaga,titular:t.titular,vencimento:t.vencimento,compras:0,creditos:0,pagamentos:0};
    if (t.tipo === 'statement_payment') group.pagamentos += Math.abs(t.valor);
    else if (t.tipo === 'refund') group.creditos += Math.abs(t.valor);
    else group.compras += t.valor;
    groups.set(key,group);
  }
  return [...groups.values()].sort((a,b) => b.vencimento.localeCompare(a.vencimento));
}

function statementStatus(bill) {
  if (!bill.id) return '—';
  return `<button type="button" class="pill ${bill.paga ? 'ok' : 'no'}" data-statement="${esc(bill.id)}"
    aria-label="${esc((bill.paga ? 'Desfazer pagamento de ' : 'Marcar como paga: ') + TIT[bill.titular] + ' ' + formatDate(bill.vencimento))}">
    ${bill.paga ? 'Paga · desfazer' : 'Marcar como paga'}</button>`;
}
for (const id of ['despFaturas','cardReconcile']) {
  $(id).addEventListener('click', e => {
    const button = e.target.closest('[data-statement]');
    const entry = button && STATE.cartao.find(t => t.faturaId === button.dataset.statement);
    if (!entry) return;
    void withBtn(button, () => salvar('apiPagarFatura',[entry.faturaId,!entry.faturaPaga],
      entry.faturaPaga ? 'Fatura marcada como pendente.' : 'Fatura marcada como paga.'));
  });
}

function cartaoStats(tit){
  const tx = STATE.cartao.filter(t => Number(t.valor) > 0 && (!tit || t.titular === tit));
  const meses = [...new Set(tx.map(fat))].sort().slice(-3);
  const ult = tx.filter(t => meses.includes(fat(t)));
  const n = meses.length || 1, total = ult.reduce((s,t) => s + Number(t.valor), 0);
  const parc = ult.filter(t => parcelPattern.test(t.descricao)).reduce((s,t) => s + Number(t.valor), 0);
  return { tx, meses, ult, n, total, parc, media: meses.length ? total/n : 0 };
}
const linhasPlano = (tit, year = budgetYear) => (STATE.plano?.byYear?.[year] || []).filter(p => {
  return !p.receita && (tit ? titularDaLinha(p.item) === tit : N(p.item).includes('nubank'));
});
const planoMes = tit => linhasPlano(tit).reduce((s,p) => s + p.meses.reduce((a,b) => a+b, 0), 0) / 12;
const nomeLoja = s => String(s).toLowerCase().replace(/\s*-\s*parcela.*$/,'').replace(/^(ifd|dl|pg|mp|stb|mlp|shopee|amazonmktplc|cappta|d curit)\s*\*\s*/,'')
  .replace(/[^a-zà-ú0-9 ]/g,' ').replace(/\s+/g,' ').trim().slice(0,28) || 'outros';

function renderCartao(){
  renderCardForecast();
  const view = $('cardView').value;
  const S = cartaoStats(view);
  const plMes = planoMes(view), gap = S.media - plMes;
  const quem = view ? esc(TIT[view]) : 'família';

  // Comparativo por titular
  const comp = Object.keys(TIT).map(t => ({ t, s:cartaoStats(t), p:planoMes(t) }));
  const tot = { media:comp.reduce((a,c)=>a+c.s.media,0), p:comp.reduce((a,c)=>a+c.p,0), parc:comp.reduce((a,c)=>a+c.s.parc/c.s.n,0) };
  $('cardComp').innerHTML = tbl(['Titular','Faturas','Média/mês',`Plano ${budgetYear}/mês`,'Diferença','Parcelados/mês','% família'],
    comp.map(({t,s,p}) => `<tr><td>${tag(t)}</td><td>${s.meses.map(formatDate).join(' · ') || '—'}</td><td>${fmtMoney(s.media)}</td>
      <td>${p ? fmtMoney(p) : '—'}</td><td style="color:${p && s.media>p ? 'var(--red)' : 'var(--green)'}">${p && s.media ? fmtMoney(s.media-p) : '—'}</td>
      <td>${fmtMoney(s.parc/s.n)}</td><td>${tot.media ? (s.media/tot.media*100).toFixed(0)+'%' : '—'}</td></tr>`)
    .concat([`<tr><td><b>Total</b></td><td></td><td><b>${fmtMoney(tot.media)}</b></td><td><b>${tot.p ? fmtMoney(tot.p) : '—'}</b></td>
      <td style="color:${tot.p && tot.media>tot.p ? 'var(--red)' : 'var(--green)'}"><b>${tot.p ? fmtMoney(tot.media-tot.p) : '—'}</b></td><td><b>${fmtMoney(tot.parc)}</b></td><td></td></tr>`]));

  $('cardKpi').innerHTML =
      kpi(`Total ${S.meses.length} faturas · ${quem}`, fmtMoney(S.total), S.meses.map(formatDate).join(' · ') || 'sem faturas')
    + kpi('Média mensal', fmtMoney(S.media), 'Parcelados: ' + fmtMoney(S.parc/S.n) + '/mês')
    + kpi(`Plano ${budgetYear} / mês`, plMes ? fmtMoney(plMes) : '—', view ? 'linha do plano: ' + esc(TIT[view]) : 'soma das linhas Nubank')
    + kpi(`Estimativa ${budgetYear}`, S.tx.length ? fmtMoney(sum(forecasts().filter(c => !view || c.tit === view).flatMap(c => c.months.map(m => m.estimated ?? 0)))) : '—', !view && comp.some(c => !c.s.tx.length) ? 'estimativa parcial por titular' : 'veja a distribuição mensal');

  const cats = sumBy(S.ult, 'categoria');
  $('cardCat').innerHTML = tbl(['Categoria','Média/mês','%','Total das faturas'],
    cats.map(([c,v]) => `<tr><td>${esc(c)}</td><td>${fmtMoney(v/S.n)}</td><td>${(v/S.total*100).toFixed(1)}%</td><td>${fmtMoney(v)}</td></tr>`),
    'Importe as faturas.');

  $('cardTop').innerHTML = tbl(['Top estabelecimentos','Total 3 faturas'],
    sumBy(S.ult, t => nomeLoja(t.descricao)).slice(0,10).map(([d,v]) => `<tr><td>${esc(d)}</td><td>${fmtMoney(v)}</td></tr>`));

  const rec = Object.create(null);
  S.ult.filter(t => !parcelPattern.test(t.descricao)).forEach(t => { const k = nomeLoja(t.descricao); (rec[k] = rec[k] || new Set()).add(fat(t)); });
  const recs = Object.entries(rec).filter(([,s]) => s.size >= 2)
    .map(([k]) => [k, S.ult.filter(t => !parcelPattern.test(t.descricao) && nomeLoja(t.descricao) === k).reduce((s,t) => s + Number(t.valor), 0)/S.n])
    .sort((a,b) => b[1]-a[1]);
  $('cardRec').innerHTML = tbl(['Recorrente (2+ faturas)','Média/mês'],
    recs.map(([d,v]) => `<tr><td>${esc(d)}</td><td>${fmtMoney(v)}</td></tr>`), 'Importe 2 ou mais faturas.');

  const tips = [];
  const flexible = sumBy(S.ult.filter(t => !parcelPattern.test(t.descricao) &&
    ['Alimentação Fora','Compras','Assinaturas'].includes(t.categoria)), 'categoria');
  flexible.forEach(([category, value]) => {
    tips.push(`<b>${esc(category)}</b>: ${fmtMoney(value/S.n)}/mês em compras sem parcela. Uma redução simulada de 20% libera ${fmtMoney(value/S.n*.2)}/mês.`);
  });
  if (S.media && plMes && gap > 0) tips.push(`Média ${fmtMoney(gap)}/mês acima do plano ${budgetYear}. Teto semanal sugerido: ${fmtMoney(plMes/4.3)}.`);
  if (S.parc) tips.push(`Parcelados: ${fmtMoney(S.parc/S.n)}/mês já comprometidos. Evite novas parcelas até as atuais terminarem.`);
  $('cardTips').innerHTML = '<label>Dicas</label>' + (tips.map(t => `<p style="font-size:13px;margin:0 0 10px">💡 ${t}</p>`).join('')
    || '<p style="color:var(--text2);font-size:13px">Importe as faturas para ver as dicas.</p>');

  const visible = STATE.cartao.filter(t => !view || t.titular === view);
  $('cardReconcile').innerHTML = tbl(['Cartão','Vencimento','Compras','Créditos','Total líquido','Pagamentos no arquivo','Status da fatura'],
    summarizeStatements(visible).map(g =>
      `<tr><td>${tag(g.titular)}</td><td>${formatDate(g.vencimento)}</td><td>${fmtMoney(g.compras)}</td>
        <td>${fmtMoney(g.creditos)}</td><td>${fmtMoney(g.compras-g.creditos)}</td><td>${fmtMoney(g.pagamentos)}</td><td>${statementStatus(g)}</td></tr>`),
    'Importe uma fatura para ver a conciliação.');
  $('cardTx').innerHTML = tbl(['Data','Fatura','Titular','Descrição','Categoria','Valor',''],
    visible.slice().sort(byDateDesc).map(t => `<tr><td>${formatDate(t.data)}</td><td>${formatDate(fat(t))}</td><td>${tag(t.titular)}</td>
      <td>${esc(t.descricao)}</td><td>${esc(t.tipo === 'statement_payment' ? 'Pagamento' : t.tipo === 'refund' ? 'Crédito / estorno' : t.categoria)}</td><td>${fmtMoney(t.valor)}</td><td style="white-space:nowrap">${acts('cartao',t.row)}</td></tr>`),
    'Nenhuma transação importada.');
}

/* ================= PLANO: DEZ/2026 + 2027 ================= */
function titularDaLinha(item){
  const k = N(item);
  if (!k.includes('nubank')) return null;
  return Object.keys(TIT).find(id => N(TIT[id]) === k) || null;
}

function renderPlano(){
  const P = STATE.plano;
  if (!P) {
    const msg = 'Importe o Excel pela aba Plano para carregar os valores.';
    ['dezKpi','p27Kpi'].forEach(id => $(id).innerHTML = '');
    $('dezTable').innerHTML = tbl(['Plano'], [], msg);
    $('p27Table').innerHTML = tbl(['Plano'], [], msg);
    return;
  }

  // ---- Prévia Dezembro/2026
  const prev = (P.dez2026 || []).filter(x => !x.receita);
  const recPrev = (P.dez2026 || []).filter(x => x.receita).reduce((s,x) => s + x.valor, 0);
  const real = STATE.despesas.filter(d => String(d.data).startsWith('2026-12'));
  const usados = new Set();
  const linhas = prev.map(p => {
    const tit = titularDaLinha(p.item);
    if (tit) {
      const v = STATE.cartao.filter(t => t.titular === tit && t.tipo !== 'statement_payment' && fat(t) === '2026-12').reduce((s,t) => s + Number(t.valor), 0);
      return { item:p.item, prev:p.valor, lanc:v };
    }
    const k = N(p.item).slice(0,5);
    const m = real.filter(d => {
      const n = N(d.descricao);
      return n && !usados.has(d.row) && (n.includes(k) || N(p.item).includes(n.slice(0,5)));
    });
    m.forEach(d => usados.add(d.row));
    return { item:p.item, prev:p.valor, lanc:m.reduce((s,d) => s + Number(d.valor), 0) };
  });
  const extra = real.filter(d => !usados.has(d.row)).reduce((s,d) => s + Number(d.valor), 0);
  const tPrev = linhas.reduce((s,l) => s + l.prev, 0), tLanc = linhas.reduce((s,l) => s + l.lanc, 0) + extra;

  $('dezKpi').innerHTML =
      kpi('Receita prevista', fmtMoney(recPrev))
    + kpi('Despesa prevista', fmtMoney(tPrev))
    + kpi('Lançado no app', fmtMoney(tLanc), tPrev ? (tLanc/tPrev*100).toFixed(0) + '% do previsto' : '')
    + kpi('Saldo previsto', fmtMoney(recPrev - tPrev), '', recPrev - tPrev >= 0 ? 'var(--green)' : 'var(--red)');

  const st = l => l.lanc > l.prev*1.05 ? '⚠️ acima' : l.lanc >= l.prev*0.98 ? '✅ ok' : l.lanc ? '⏳ parcial' : '⏳ pendente';
  $('dezTable').innerHTML = tbl(['Conta','Previsto','Lançado','Diferença','Status'],
    linhas.sort((a,b) => b.prev - a.prev).map(l =>
      `<tr><td>${esc(l.item)}${titularDaLinha(l.item) ? ' <span style="color:var(--text2);font-size:11px">(fatura 12/2026)</span>' : ''}</td>
       <td>${fmtMoney(l.prev)}</td><td>${fmtMoney(l.lanc)}</td>
       <td style="color:${l.lanc>l.prev?'var(--red)':'var(--text2)'}">${fmtMoney(l.lanc-l.prev)}</td><td>${st(l)}</td></tr>`)
    .concat(extra ? [`<tr><td><b>Não previstos</b></td><td>-</td><td>${fmtMoney(extra)}</td><td style="color:var(--red)">${fmtMoney(extra)}</td><td>⚠️</td></tr>`] : []),
    'Sem despesas previstas para dezembro.');

}

const budgetKey = value => String(value ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').trim().toLowerCase();
const reserveLabel = value => /^(?:(?:aporte|resgate|saldo|transferencia)(?:\s+(?:da|de|para|em))?\s+)?(?:caixinha|poupanca|reserva)(?:\b|$)/.test(budgetKey(value));
function isReservedIncome(entry) {
  return entry.categoria === 'Valor já guardado em reserva'
    || (!['Saldo inicial disponível','Receita recebida'].includes(entry.categoria) && reserveLabel(entry.fonte));
}
function isReceivedIncome(entry) {
  return entry.categoria !== 'Saldo inicial disponível' && !isReservedIncome(entry);
}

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
    if (year >= 2027 && !String(row[1] ?? '').trim() && columns.every(i => row[i] == null || row[i] === '')) {
      category = item;
      continue;
    }
    if (reserveLabel(item)) continue;
    lines.push({ item, categoria:category, receita:section === 'receita', meses:columns.map(i => amount(row[i]) || 0) });
  }
  return lines;
}

const sum = values => values.reduce((a,b) => a + b, 0);
const yearMonth = index => `${Math.floor(index / 12)}-${String(index % 12 + 1).padStart(2, '0')}`;
const monthIndex = value => {
  const m = /^(\d{4})-(0[1-9]|1[0-2])$/.exec(value);
  return m ? Number(m[1]) * 12 + Number(m[2]) - 1 : NaN;
};
const parcelPattern = /\b(?:parcela\s*[:#-]?\s*)?(\d{1,2})\s*\/\s*(\d{1,2})\b(?!\/)/i;

function cardForecast(tx, caps, year = budgetYear) {
  const firstMonth = year * 12;
  const bills = [...new Set(tx.map(fat).filter(m => Number.isFinite(monthIndex(m))))].sort();
  const history = bills.filter(m => m < budgetMonthKey(year,0).slice(0,7)).slice(-3);
  const sample = history.length ? history : bills.slice(-3);
  const remaining = Math.round(sum(tx.filter(t => sample.includes(fat(t)) && !parcelPattern.test(t.descricao)).map(t => Number(t.valor))) / (sample.length || 1) * 100) / 100;
  const plans = new Map();
  const actual = new Map();
  for (const t of tx) {
    const month = monthIndex(fat(t));
    if (!Number.isFinite(month)) continue;
    actual.set(month, (actual.get(month) || 0) + Number(t.valor));
    const p = parcelPattern.exec(t.descricao);
    if (!p) continue;
    const current = Number(p[1]), count = Number(p[2]);
    if (current < 1 || current > count || count < 2) continue;
    const first = month - current + 1;
    const name = String(t.descricao).replace(parcelPattern, '').replace(/\s*[-–]\s*$/, '').trim();
    const key = JSON.stringify([budgetKey(name), count, first]);
    const group = plans.get(key) || [];
    group.push({ name, value:Number(t.valor), current, count, first, month, end:first + count - 1 });
    plans.set(key, group);
  }
  const installments = [...plans.values()].flatMap(group => {
    const latestByPurchase = [];
    group.sort((a,b) => a.month - b.month).forEach(parcel => {
      const possible = latestByPurchase.filter(p => p.month < parcel.month);
      possible.sort((a,b) => Math.abs(a.value - parcel.value) - Math.abs(b.value - parcel.value));
      // Match at most one installment per purchase in each statement.
      if (possible.length) latestByPurchase[latestByPurchase.indexOf(possible[0])] = parcel;
      else latestByPurchase.push(parcel);
    });
    return latestByPurchase;
  }).filter(p => p.first < firstMonth + 12 && p.end >= firstMonth);
  const months = caps.map((cap, i) => {
    const month = firstMonth + i;
    const parcel = sum(installments.filter(p => p.first <= month && p.end >= month).map(p => p.value));
    const imported = actual.get(month);
    const estimated = sample.length ? Math.max(parcel + remaining, imported || 0) : null;
    return { cap, parcel, imported, estimated, safe:Math.max(cap, estimated ?? 0) };
  });
  return { months, installments, sample, remaining };
}

function forecasts(year = budgetYear) {
  return Object.keys(TIT).map(tit => {
    const tx = STATE.cartao.filter(t => t.titular === tit && Number(t.valor) > 0);
    const caps = MESES.map((_,i) => sum(linhasPlano(tit,year).map(p => p.meses[i])));
    return { tit, ...cardForecast(tx,caps,year) };
  });
}

function renderCardForecast() {
  $('cardYearHeading').textContent = 'Cartão mês a mês em ' + budgetYear;
  const cards = forecasts().filter(card => !$('cardView').value || card.tit === $('cardView').value);
  $('cardForecast').innerHTML = tbl(['Mês','Parcelas','Estimativa¹','Teto do plano','Ação'],
    MESES.map((month,i) => {
      const rows = cards.map(c => c.months[i]);
      const known = rows.filter(r => r.estimated !== null);
      const gap = sum(known.map(r => Math.max(0, r.estimated - r.cap)));
      return `<tr><td>${month}/${budgetYear}</td><td>${known.length ? fmtMoney(sum(known.map(r => r.parcel))) : '—'}</td>
        <td>${known.length ? fmtMoney(sum(known.map(r => r.estimated))) : '—'}${known.length && known.length < rows.length ? ' (parcial)' : ''}</td>
        <td>${STATE.plano ? fmtMoney(sum(rows.map(r => r.cap))) : '—'}</td><td>${!STATE.plano || !known.length ? '—' : gap ? 'Reduzir ' + fmtMoney(gap) : 'Dentro do teto'}</td></tr>`;
    }));
  const endings = cards.flatMap(c => c.installments.map(p => ({ ...p, titular:TIT[c.tit] }))).sort((a,b) => a.end - b.end);
  $('installments').innerHTML = tbl(['Compra','Titular','Última observada','Término previsto','Alívio/mês'],
    endings.map(p => `<tr><td>${esc(p.name)}</td><td>${esc(p.titular)}</td><td>${p.current}/${p.count} · ${formatDate(yearMonth(p.month))}</td><td>${formatDate(yearMonth(p.end))}</td><td>${fmtMoney(p.value)}</td></tr>`),
    'Importe faturas com o número da parcela (ex.: 3/12) para montar o calendário.');
  $('cardMilestones').innerHTML = endings.map(p => {
    const finalSeen = p.current === p.count;
    return `<div class="card"><strong>${esc(p.name)} · ${esc(p.titular)}</strong><p>${finalSeen ? 'Última parcela registrada' : 'Última parcela prevista'} em ${formatDate(yearMonth(p.end))}. Libera ${fmtMoney(p.value)}/mês a partir de ${formatDate(yearMonth(p.end + 1))}.</p></div>`;
  }).join('') || 'Os marcos aparecem após a importação das faturas parceladas.';
}

function planSource(item, index) {
  return `plano:${budgetMonthKey(budgetYear,index).slice(0,7)}:${item.receita ? 'income' : 'expense'}:${item.item}`;
}
function launchKey(kind) {
  return plannedLaunch?.kind === kind ? plannedLaunch.key : null;
}
function clearPlannedLaunch() {
  plannedLaunch = null;
  for (const id of ['receitaPlanoNotice','despesaPlanoNotice']) $(id).hidden = true;
}
$('limparReceitaPlano').addEventListener('click', () => {
  $('recFonte').value = '';
  $('recValor').value = '';
  $('recData').value = hojeLocal();
  clearPlannedLaunch();
  $('recFonte').focus();
});
$('limparDespesaPlano').addEventListener('click', () => {
  $('despDesc').value = '';
  $('despValor').value = '';
  $('despData').value = hojeLocal();
  clearPlannedLaunch();
  $('despDesc').focus();
});
function startPlannedLaunch(item, index){
  clearPlannedLaunch();
  const kind = item.receita ? 'income' : 'expense';
  plannedLaunch = {kind,key:planSource(item,index)};
  const date = budgetMonthKey(budgetYear,index);
  if (item.receita) {
    $('recFonte').value = item.item;
    $('recData').value = date;
    $('recValor').value = item.meses[index].toFixed(2);
    $('recNatureza').value = '';
    $('receitaPlanoNotice').hidden = false;
    document.querySelector('[data-tab="receitas"]').click();
    $('recConta').focus();
  } else {
    $('despDesc').value = item.item;
    $('despData').value = date;
    $('despValor').value = item.meses[index].toFixed(2);
    $('despesaPlanoNotice').hidden = false;
    document.querySelector('[data-tab="despesas"]').click();
    $('despConta').focus();
  }
}

function renderBudgetGroup(id, plan, month, income) {
  const lines = plan.map((item,index) => ({ item,index })).filter(({item}) => item.receita === income)
    .sort((a,b) => (a.item.categoria || '').localeCompare(b.item.categoria || '', 'pt-BR')
      || a.item.item.localeCompare(b.item.item,'pt-BR'));
  $(id + 'Total').textContent = fmtMoney(sum(lines.map(({item}) => item.meses[month])));
  const recorded = new Set([...STATE.receitas,...STATE.despesas].map(t => t.origem));
  $(id).innerHTML = tbl(['Grupo','Conta','Valor previsto','Ações'],
    lines.map(({item,index}) => {
      const key = planSource(item, month);
      const action = recorded.has(key) ? '<span>Lançado</span>'
        : !income && titularDaLinha(item.item) ? '<span>Importar fatura</span>'
        : item.meses[month] > 0 ? `<button type="button" class="btn-mini" data-launch-index="${index}"
          aria-label="Lançar ${esc(item.item)}">Lançar</button>` : '';
      return `<tr><td data-label="Grupo">${esc(item.categoria || 'Geral')}</td>
        <td data-label="Conta">${esc(item.item)}</td><td data-label="Previsto">${fmtMoney(item.meses[month])}</td>
        <td><div class="budget-row-actions"><button type="button" class="btn-mini" data-budget-index="${index}"
          aria-label="Editar valor previsto de ${esc(item.item)}">Editar</button>${action}</div></td></tr>`;
    }), income ? 'Nenhuma receita prevista.' : 'Nenhuma despesa prevista.');

}

const budgetDialog = $('budgetDialog');
const budgetForm = $('budgetEditForm');
let budgetEdit = null;
for (const id of ['budgetIncome','budgetExpense']) {
  $(id).addEventListener('click', e => {
    const button = e.target.closest('[data-budget-index], [data-launch-index]');
    const item = button && STATE.plano?.byYear?.[budgetYear]?.[Number(button.dataset.budgetIndex ?? button.dataset.launchIndex)];
    if (!item) return;
    const index = Number($('budgetMonth').value);
    if (button.hasAttribute('data-launch-index')) {
      startPlannedLaunch(item,index);
      return;
    }
    const month = budgetMonthKey(budgetYear,index);
    budgetEdit = { id:item.ids?.[index], month, label:item.item,
      category:item.categoria, income:item.receita, family:$('familia').value };
    $('budgetEditContext').textContent = `${item.item} · ${MESES[index]}/${budgetYear}`;
    $('budgetEditValue').value = item.meses[index].toFixed(2);
    $('budgetEditError').textContent = '';
    budgetDialog.showModal();
    $('budgetEditValue').select();
  });
}
$('budgetEditCancel').addEventListener('click', () => budgetDialog.close());
budgetForm.addEventListener('submit', e => {
  e.preventDefault();
  const edit = budgetEdit;
  if (!edit || edit.family !== $('familia').value || !budgetForm.reportValidity()) return;
  const total = $('budgetEditValue').value;
  void withBtn(budgetForm.querySelector('[type="submit"]'), async () => {
    const saved = await salvar('apiEditPlano',[{...edit,total}],'Valor previsto atualizado.');
    if (saved) budgetDialog.close();
    else $('budgetEditError').textContent = 'Não foi possível salvar. Atualize o plano e tente novamente.';
  });
});

function renderBudget() {
  $('budgetYearHeading').textContent = 'Projeção mensal de ' + budgetYear;
  $('suggestionTarget').textContent = `Destino: ${MONTHS_PT[Number($('budgetMonth').value)]} de ${budgetYear}`;
  $('decemberPreview').hidden = budgetYear !== 2027;
  const plan = STATE.plano?.byYear?.[budgetYear] || [];
  const cards = forecasts();
  const data = MESES.map((month,i) => {
    const revenue = sum(plan.filter(p => p.receita).map(p => p.meses[i]));
    const expenses = sum(plan.filter(p => !p.receita).map(p => p.meses[i]));
    const extra = sum(cards.map(c => c.months[i].safe - c.months[i].cap));
    const key = budgetMonthKey(budgetYear,i).slice(0,7);
    const incomeActual = sum(STATE.receitas.filter(t => t.data.startsWith(key) && isReceivedIncome(t)).map(t => t.valor));
    const expenseActual = sum(STATE.despesas.filter(t => t.data.startsWith(key)).map(t => t.valor))
      + sum(STATE.cartao.filter(t => t.tipo !== 'statement_payment' && fat(t) === key).map(t => t.valor));
    return { month, revenue, expenses, extra, balance:revenue - expenses - extra, incomeActual, expenseActual };
  });
  const baseline = sum(data.map(d => d.revenue - d.expenses));
  const projected = sum(data.map(d => d.balance));
  $('p27Kpi').innerHTML = plan.length ? kpi('Receita prevista',fmtMoney(sum(data.map(d => d.revenue))))
    + kpi('Despesa prevista',fmtMoney(sum(data.map(d => d.expenses))))
    + kpi('Saldo do plano',fmtMoney(baseline))
    + kpi('Saldo conservador',fmtMoney(projected)) : '';
  let running = 0;
  $('p27Table').innerHTML = tbl(['Mês','Receitas previstas','Despesas do plano','Receitas lançadas','Despesas lançadas','Margem extra cartão','Saldo conservador','Acumulado'],
    plan.length ? data.map(d => {
      running += d.balance;
      return `<tr><td>${d.month}/${budgetYear}</td><td>${fmtMoney(d.revenue)}</td><td>${fmtMoney(d.expenses)}</td><td>${fmtMoney(d.incomeActual)}</td><td>${fmtMoney(d.expenseActual)}</td><td>${fmtMoney(d.extra)}</td>
        <td style="color:var(--${d.balance < 0 ? 'red' : 'green'})">${fmtMoney(d.balance)}</td><td>${fmtMoney(running)}</td></tr>`;
    }) : [], 'Adicione contas previstas ou importe uma planilha para montar o plano.');
  const month = Number($('budgetMonth').value);
  renderBudgetGroup('budgetIncome', plan, month, true);
  renderBudgetGroup('budgetExpense', plan, month, false);
  const d = data[month];
  $('budgetMonthSummary').innerHTML = plan.length
    ? kpi('Receitas previstas',fmtMoney(d.revenue)) + kpi('Despesas previstas',fmtMoney(d.expenses))
      + kpi('Saldo previsto',fmtMoney(d.balance),'Inclui margem estimada dos cartões')
    : '';
  const candidates = plan.filter(p => !p.receita && /internet|energia|faxina|doacoes|volei/i.test(budgetKey(p.item)) && p.meses[month] > 0)
    .sort((a,b) => b.meses[month] - a.meses[month]);
  const flagged = cards.filter(c => c.months[month].safe > c.months[month].cap);
  $('budgetTips').innerHTML = plan.length ? [
    d.balance < -0.005 ? `<p><strong>Déficit em ${d.month}/${budgetYear} de ${fmtMoney(-d.balance)}.</strong> Esse é o ajuste mínimo para equilibrar o mês.</p>` : '',
    ...flagged.map(c => `<p><strong>${esc(TIT[c.tit])}</strong> · reduzir ${fmtMoney(c.months[month].safe - c.months[month].cap)} para voltar ao teto. As parcelas ocupam ${fmtMoney(c.months[month].parcel)} do mês.</p>`),
    ...candidates.map(p => `<p>${esc(p.item)} · ${fmtMoney(p.meses[month])} previstos. Uma redução simulada de 10% libera ${fmtMoney(p.meses[month] * .1)}.</p>`)
  ].join('') || '<p>Sem alertas no mês selecionado.</p>' : '';
}

$('budgetYear').value = String(budgetYear);
$('budgetMonth').replaceChildren(...MONTHS_PT.map((name,i) => new Option(name,String(i))));
$('budgetMonth').value = '0';
$('budgetMonth').addEventListener('change', () => { clearSuggestions(); renderBudget(); });
$('budgetYear').addEventListener('change', () => {
  const year = Number($('budgetYear').value);
  if (!$('budgetYear').reportValidity() || !Number.isInteger(year) || year < 1900 || year > 9998) {
    $('budgetYear').value = String(budgetYear);
    return;
  }
  budgetYear = year;
  clearSuggestions();
  renderBudget();
  renderCartao();
});

const reviewDialog = $('budgetReviewDialog');
let budgetReview = null;
function clearBudgetReview() {
  reviewDialog.close();
  budgetReview = null;
  $('budgetReviewTable').replaceChildren();
  for (const id of ['budgetReviewSummary','budgetReviewErrors','budgetReviewError','budgetReviewEffect']) {
    $(id).replaceChildren();
  }
}
function showBudgetReview(entries, errors) {
  const family = $('familia').value;
  if (!family) return;
  const comparison = previewBudgetDraft(entries,STATE.plano?.entries || []);
  budgetReview = { family, comparison, errors };
  const newCount = comparison.filter(row => row.change === 'new').length;
  const changedCount = comparison.filter(row => row.change === 'changed').length;
  $('budgetReviewSummary').textContent = comparison.length
    ? `${newCount} novos valores · ${changedCount} com diferença · ${comparison.length - newCount - changedCount} iguais.`
    : 'Nenhum valor encontrado. Preencha pelo menos uma célula.';
  $('budgetReviewErrors').replaceChildren(...errors.map(error => {
    const p = document.createElement('p');
    p.textContent = error;
    return p;
  }));
  $('budgetReviewError').textContent = '';
  $('budgetOverwriteOption').hidden = !changedCount;
  $('budgetOverwrite').checked = false;
  $('budgetReviewTable').innerHTML = tbl(['Conta','Mês','Salvo','Na revisão'],
    comparison.map(row => `<tr><td>${esc(row.label)} · ${row.kind === 'income' ? 'Receita' : 'Despesa'}</td>
      <td>${formatDate(row.month.slice(0,7))}</td><td>${row.prior ? fmtMoney(row.prior.amount_cents/100) : '—'}</td>
      <td>${fmtMoney(row.amount_cents/100)}</td></tr>`),'Nenhum valor para revisar.');
  updateReviewEffect();
  if (!reviewDialog.open) reviewDialog.showModal();
}
function updateReviewEffect() {
  if (!budgetReview) return;
  const overwrite = $('budgetOverwrite').checked;
  const { comparison,errors } = budgetReview;
  const count = comparison.filter(row => row.change === 'new' || (overwrite && row.change === 'changed')).length;
  $('budgetReviewSave').disabled = !!errors.length || !count;
  $('budgetReviewEffect').textContent = errors.length ? 'Corrija os itens acima e importe novamente.'
    : overwrite ? 'A atualização vale para as contas e os meses mostrados nesta revisão.'
    : 'Por padrão, o aplicativo preserva os valores já salvos e inclui apenas os novos.';
}
$('budgetOverwrite').addEventListener('change', updateReviewEffect);
$('budgetReviewCancel').addEventListener('click', clearBudgetReview);
$('budgetReviewForm').addEventListener('submit', async e => {
  e.preventDefault();
  if (!budgetReview || budgetReview.family !== $('familia').value || budgetReview.errors.length) return;
  const overwrite = $('budgetOverwrite').checked;
  const entries = budgetReview.comparison
    .filter(row => row.change === 'new' || (overwrite && row.change === 'changed'))
    .map(({ month,kind,label,category,amount_cents }) => ({month,kind,label,category,amount_cents}));
  if (!entries.length) return;
  const button = $('budgetReviewSave');
  button.disabled = true;
  $('budgetOverwrite').disabled = true;
  try {
    const ok = await salvar('apiSavePlano',[{entries,overwrite}],'Plano salvo.',
      result => `${result.saved} valores previstos salvos.`);
    if (ok) {
      clearBudgetReview();
      $('budgetCreateForm').reset();
    } else $('budgetReviewError').textContent = 'Falha ao salvar. Revise as previsões e tente novamente.';
  } finally {
    $('budgetOverwrite').disabled = false;
    updateReviewEffect();
  }
});

$('budgetCreateForm').addEventListener('submit', e => {
  e.preventDefault();
  const form = e.currentTarget;
  if (!form.reportValidity()) return;
  const label = $('budgetNewLabel').value.trim();
  if (!label) return showMsg('error','Informe a conta prevista.');
  const first = Number($('budgetMonth').value);
  const last = $('budgetNewRepeat').checked ? 11 : first;
  let amount_cents;
  try { amount_cents = cents($('budgetNewAmount').value,true); }
  catch (error) { showMsg('error',error.message); return; }
  const kind = $('budgetNewKind').value;
  const category = $('budgetNewCategory').value.trim() || null;
  const entries = Array.from({ length:last-first+1 }, (_,i) => ({
    month:budgetMonthKey(budgetYear,first+i),kind,label,category,amount_cents,
  }));
  showBudgetReview(entries,[]);
});

$('budgetTemplate').addEventListener('click', e => withBtn(e.currentTarget, () => {
  if (!window.XLSX) throw new Error('O leitor de Excel não carregou. Atualize a página.');
  XLSX.writeFile(budgetTemplate(XLSX,budgetYear),`Minha-Conta-Familia-${budgetYear}.xlsx`,{compression:true});
}));

$('budgetFile').addEventListener('change', async e => {
  const family = $('familia').value;
  const year = budgetYear;
  const file = e.target.files[0];
  if (!file || !family) return;
  e.target.disabled = true;
  try {
    if (!window.XLSX) throw new Error('O leitor de Excel não carregou. Atualize a página e tente novamente.');
    const book = XLSX.read(await file.arrayBuffer(), { cellDates:true, cellFormula:false });
    if ($('familia').value !== family || budgetYear !== year || !activeUser) return;
    const sheet = book.Sheets[`Plano ${year}`];
    const grid = current => XLSX.utils.sheet_to_json(current,{header:1,defval:null});
    if (sheet) {
      const draft = readBudgetTemplate(grid(sheet),year);
      showBudgetReview(draft.entries,draft.errors);
      return;
    }
    const monthOf = cell => cell instanceof Date ? cell.getMonth() : MESES.findIndex(m => budgetKey(cell).slice(0,3) === m.toLowerCase());
    const legacy = book.Sheets[`Contas ${year}`];
    if (!legacy) throw new Error(`Selecione o ano correspondente ao arquivo. Procure uma aba Plano ${year} ou Contas ${year}.`);
    const lines = parseBudget(grid(legacy),year,monthOf,parseNum);
    const previous = year === 2027 && book.Sheets['Contas 2026'];
    const december = previous ? parseBudget(grid(previous),2026,monthOf,parseNum)
      .map(p => ({item:p.item,receita:p.receita,valor:p.meses[11]})).filter(p => p.valor) : [];
    showBudgetReview(makePlanRows({lines,year,december}),[]);
  } catch (error) {
    showMsg('error',error.message);
  } finally {
    e.target.value = '';
    e.target.disabled = false;
  }
});

/* ================= ANÁLISE E SUGESTÕES ================= */
function expensePeriod(month) {
  const own = STATE.despesas.filter(t => t.data.startsWith(month));
  const card = STATE.cartao.filter(t => fat(t) === month && t.tipo !== 'statement_payment');
  const income = sum(STATE.receitas.filter(t => t.data.startsWith(month) && isReceivedIncome(t)).map(t => t.valor));
  return { income, expense:sum(own.map(t => t.valor)) + sum(card.map(t => t.valor)),
    card:sum(card.map(t => t.valor)) };
}
function renderInsights(month, actual) {
  const today = hojeLocal();
  const allBills = summarizeStatements(STATE.cartao).map(g => ({...g,label:TIT[g.titular] || 'Cartão'}));
  const { overdue,upcoming } = upcomingBills(today,STATE.despesas,allBills);
  const list = bills => `<ul class="long-list">${bills.map(t =>
    `<li><strong>${esc(t.label)}</strong> · ${formatDate(t.date)} · ${fmtMoney(t.amount)} <small>(${t.type})</small></li>`).join('')}</ul>`;
  $('upcomingBills').innerHTML = (overdue.length ? `<details><summary>${overdue.length} contas atrasadas</summary>${list(overdue)}</details>` : '')
    + (upcoming.length ? list(upcoming) : '<p>Nenhuma conta a vencer nos próximos 7 dias.</p>')
    + (upcoming.length || overdue.length ? '<button type="button" class="btn-secondary" id="upcomingOpenExpenses">Abrir despesas para conferir</button>' : '');
  $('upcomingOpenExpenses')?.addEventListener('click', () => {
    const nextMonth = (upcoming[0] || overdue[0]).date.slice(0,7);
    $('mesFiltro').value = nextMonth;
    updateMesLabel();
    renderAll();
    document.querySelector('[data-tab="despesas"]').click();
    $('despMesFiltro').focus();
  });

  const periodRows = STATE.plano?.entries.filter(t => t.month.startsWith(month)) ?? [];
  const planned = sum(periodRows.filter(t => t.kind === 'expense').map(t => t.amount_cents))/100;
  const expenses = [
    {label:'Previsto',value:periodRows.length ? planned : null},
    {label:'Lançado',value:actual.expense},
    {label:'Pago',value:actual.paid},
  ];
  const width = Math.max(1,...expenses.map(x => Math.abs(x.value ?? 0)));
  const bar = (value,max) => value == null ? '' : `<div class="chart-track" aria-hidden="true"><span
    class="${value < 0 ? 'negative' : ''}" style="width:${Math.min(100,Math.abs(value)/max*100)}%"></span></div>`;
  $('expenseChart').innerHTML = `<ul class="chart-list">${expenses.map(t =>
    `<li>${t.label}: <strong>${t.value == null ? 'sem plano' : fmtMoney(t.value)}</strong>${bar(t.value,width)}</li>`).join('')}</ul>`;

  const categoryPlan = new Map(), categoryActual = new Map();
  for (const entry of periodRows.filter(row => row.kind === 'expense' && row.amount_cents > 0)) {
    const category = titularDaLinha(entry.label) ? entry.label : entry.category;
    const key = budgetKey(category);
    if (!key) continue;
    const prior = categoryPlan.get(key);
    categoryPlan.set(key,{label:category,amount:(prior?.amount || 0) + entry.amount_cents/100});
  }
  for (const entry of STATE.despesas.filter(t => t.data.startsWith(month))) {
    const key = budgetKey(entry.categoria);
    categoryActual.set(key,(categoryActual.get(key) || 0) + entry.valor);
  }
  for (const group of allBills.filter(g => g.vencimento.startsWith(month))) {
    const key = budgetKey(group.label);
    categoryActual.set(key,(categoryActual.get(key) || 0) + group.compras-group.creditos);
  }
  const alerts = [...categoryPlan.entries()].flatMap(([key,limit]) => {
    const spent = categoryActual.get(key) || 0;
    if (spent < limit.amount*0.8) return [];
    const gap = spent-limit.amount;
    return [`<li>${esc(limit.label)}: ${gap > 0.005 ? fmtMoney(gap)+' acima do plano'
      : fmtMoney(Math.max(0,-gap))+' restantes'}.</li>`];
  });
  $('categoryLimits').innerHTML = alerts.length ? '<h3>Categorias perto do limite ou acima dele</h3><ul class="long-list">'
    + alerts.join('') + '</ul>' : '';

  const byYear = new Map();
  const rows = Array.from({length:12},(_,i) => {
    const key = monthOffset(month,i);
    const year = Number(key.slice(0,4)), index = Number(key.slice(5,7))-1;
    if (!byYear.has(year)) byYear.set(year,forecasts(year));
    const cards = byYear.get(year);
    const amounts = STATE.plano?.entries.filter(t => t.month.startsWith(key)) ?? [];
    const plannedIncome = sum(amounts.filter(t => t.kind === 'income').map(t => t.amount_cents))/100;
    const plannedExpenses = sum(amounts.filter(t => t.kind === 'expense').map(t => t.amount_cents))/100;
    const extra = sum(cards.map(c => c.months[index].safe-c.months[index].cap));
    const installments = sum(cards.map(c => c.months[index].parcel));
    const incomePlanned = amounts.some(t => t.kind === 'income');
    return { key, balance:incomePlanned ? plannedIncome-plannedExpenses-extra : null,
      installments, hasCardData:cards.some(c => c.months[index].estimated !== null) };
  });
  const firstNegative = rows.find(row => row.balance != null && row.balance < -0.005);
  const firstRelief = rows.findIndex((row,i) => i > 0 && row.hasCardData && rows[i-1].hasCardData
    && rows[i-1].installments - row.installments > 0.005);
  const balanceNote = firstNegative
    ? `Primeiro saldo previsto negativo em ${formatDate(firstNegative.key)}: ${fmtMoney(firstNegative.balance)}.`
    : rows.some(row => row.balance != null) ? 'Nenhum saldo negativo entre os meses com receitas previstas.'
    : 'Inclua receitas previstas no planejamento para calcular o saldo.';
  $('forecastNote').textContent = firstRelief > 0
    ? balanceNote + ` As parcelas conhecidas diminuem em ${fmtMoney(rows[firstRelief-1].installments-rows[firstRelief].installments)} em ${formatDate(rows[firstRelief].key)}.`
    : balanceNote;
  const max = Math.max(1,...rows.map(t => Math.abs(t.balance ?? 0)));
  const maxInstallment = Math.max(1,...rows.map(t => t.installments));
  const balance = t => t.balance == null ? 'Sem receita prevista' : fmtMoney(t.balance);
  const installment = t => t.hasCardData ? fmtMoney(t.installments) : 'Sem faturas de referência';
  $('forecastChart').innerHTML = `<ul class="chart-list">${rows.map(t =>
    `<li><strong>${formatDate(t.key)}</strong><br>Saldo: <strong>${balance(t)}</strong>${bar(t.balance,max)}
      Parcelas: <strong>${installment(t)}</strong>${t.hasCardData ? bar(t.installments,maxInstallment) : ''}</li>`).join('')}</ul>`;
  $('forecastChartTable').innerHTML = tbl(['Mês','Saldo previsto','Parcelas conhecidas'],
    rows.map(t => `<tr><td>${formatDate(t.key)}</td><td>${balance(t)}</td><td>${installment(t)}</td></tr>`));
}
$('openPlanFromCharts').addEventListener('click', () => {
  const month = $('mesFiltro').value || mesLocal();
  $('budgetYear').value = String(Number(month.slice(0,4)));
  $('budgetYear').dispatchEvent(new Event('change'));
  $('budgetMonth').value = String(Number(month.slice(5,7))-1);
  renderBudget();
  document.querySelector('[data-tab="plano"]').click();
  $('budgetYear').focus();
});

let pendingSuggestions = null;
function clearSuggestions() {
  pendingSuggestions = null;
  $('budgetSuggestionsForm').hidden = true;
  $('budgetSuggestionsList').replaceChildren();
  $('suggestionStatus').textContent = '';
}
function showSuggestions(rows,month) {
  clearSuggestions();
  if (!rows.length) {
    $('suggestionStatus').textContent = 'Não encontramos valores para sugerir. Confira o mês escolhido e se há registros suficientes.';
    return;
  }
  pendingSuggestions = { family:$('familia').value, month, rows };
  $('budgetSuggestionsForm').hidden = false;
  $('suggestionStatus').textContent = `${rows.length} sugestões para ${formatDate(month)}.`;
  $('budgetSuggestionsList').innerHTML = rows.map((row,i) => `<div class="suggestion-row">
    <label class="budget-choice"><input type="checkbox" name="accept-${i}" checked>
      <span>${esc(row.label)} · ${row.kind === 'income' ? 'Receita' : 'Despesa'}<small>${esc(row.reason)}</small></span></label>
    <label>Valor (R$)<input aria-label="Valor de ${esc(row.label)}" name="amount-${i}" type="number" min="0" step="0.01"
      value="${(row.amount_cents/100).toFixed(2)}"></label></div>`).join('');
}

function suggestionData() {
  const target = budgetMonthKey(budgetYear,Number($('budgetMonth').value)).slice(0,7);
  const prior = (STATE.plano?.entries || []).filter(t => t.month.startsWith(monthOffset(target,-1)));
  return {target,prior};
}
$('copyPreviousBudget').addEventListener('click', () => {
  const {target,prior} = suggestionData();
  showSuggestions(prior.map(row => ({ ...row,month:target+'-01',reason:'Valor previsto no mês anterior' })),target);
});
$('suggestBudget').addEventListener('click', () => {
  const {target,prior} = suggestionData();
  const complete = $('historyCompleteMonth').value;
  if (!complete || complete >= mesLocal() || complete >= target) {
    clearSuggestions();
    $('suggestionStatus').textContent = 'Escolha um mês já encerrado, anterior ao mês do plano.';
    return;
  }
  const entries = [
    ...STATE.despesas.map(t => ({month:t.data,category:t.categoria,amount_cents:Math.round(t.valor*100)})),
    ...STATE.cartao.filter(t => t.tipo !== 'statement_payment').map(t =>
      ({month:fat(t),category:TIT[t.titular],amount_cents:Math.round(t.valor*100)})),
  ];
  showSuggestions(budgetSuggestions(target,prior,entries,complete).averages,target);
});
$('budgetSuggestionsForm').addEventListener('submit', e => {
  e.preventDefault();
  if (!pendingSuggestions || pendingSuggestions.family !== $('familia').value
      || pendingSuggestions.month !== suggestionData().target) return;
  const form = e.currentTarget;
  const data = new FormData(form);
  try {
    const entries = pendingSuggestions.rows.flatMap((row,i) => data.has('accept-'+i)
      ? [{...row,amount_cents:cents(data.get('amount-'+i),true)}] : []);
    if (!entries.length) {
      $('suggestionStatus').textContent = 'Escolha pelo menos uma sugestão para revisar.';
      return;
    }
    showBudgetReview(entries,[]);
  } catch (error) { $('suggestionStatus').textContent = error.message; }
});

/* ================= PERFIL, ACESSO E DADOS ================= */
let profileVersion = 0;
function clearFamilyPreferences() {
  profileVersion++;
  profile = null;
  $('profileForm').reset();
  $('reserveSimulation').reset();
  $('reserveResult').textContent = '';
  $('investmentSimulation').reset();
  $('investmentResult').textContent = '';
  $('profileStatus').textContent = '';
  $('profileActions').replaceChildren();
  $('inviteResult').value = '';
  $('inviteResultLabel').hidden = true;
  $('privacyStatus').textContent = '';
  $('memberInviteForm').reset();
}
function clearPersonalPanels() {
  clearFamilyPreferences();
  removalRequested = false;
  removalLoaded = false;
  $('removalStatus').textContent = '';
  renderRemoval();
}

async function loadProfile(family,user) {
  const version = ++profileVersion;
  try {
    const result = await readPreferences(supabase,family,user);
    if (version !== profileVersion || activeUser !== user || $('familia').value !== family) return;
    profile = result;
    if (profile) {
      for (const field of ['income','reserve','priority']) $('profileForm').elements[field].value = profile[field];
    }
    renderProfileTips();
  } catch {
    if (version === profileVersion) $('profileStatus').textContent = 'Não foi possível consultar suas respostas.';
  }
}
function renderProfileTips() {
  $('clearProfile').disabled = !profile;
  $('profileActions').replaceChildren();
  if (!profile) return;
  const month = $('mesFiltro').value || mesLocal();
  const period = expensePeriod(month);
  const guidance = {
    gap: action => `Em ${formatDate(month)}, as despesas lançadas superam a renda recebida em ${fmtMoney(action.amount)}. Revise as próximas contas em Despesas.`,
    card: action => `Em ${formatDate(month)}, simular uma redução de 10% no gasto registrado no cartão equivale a ${fmtMoney(action.amount)}. Verifique quais compras futuras podem ser reduzidas.`,
    reserve: action => action.variable ? 'Com renda variável, experimente guardar um valor menor nos meses de renda baixa e reforçar a reserva nos meses melhores.'
      : 'Escolha um valor que caiba no orçamento e simule um primeiro objetivo para sua reserva.',
    learn: () => 'Comece por um objetivo e um prazo. Compare liquidez, risco de perda e custos antes de escolher onde investir.',
    review: () => 'Escolha uma categoria para revisar e acompanhe a diferença entre previsto, lançado e pago.',
  };
  for (const action of educationSteps(profile,period)) {
    const item = document.createElement('li');
    item.textContent = guidance[action.kind](action);
    $('profileActions').append(item);
  }
}
async function saveProfile(result) {
  const family = $('familia').value, user = activeUser;
  if (!family || !user) return;
  const version = ++profileVersion;
  try {
    await writePreferences(supabase,family,user,result);
    if (version !== profileVersion || activeUser !== user || $('familia').value !== family) return;
    profile = result;
    if (!result) $('profileForm').reset();
    renderProfileTips();
    $('profileStatus').textContent = result ? 'Respostas salvas.' : 'Respostas apagadas.';
  } catch {
    if (version === profileVersion) $('profileStatus').textContent = 'Não foi possível atualizar suas respostas.';
  }
}
$('profileForm').addEventListener('submit', e => {
  e.preventDefault();
  const form = e.currentTarget;
  if (!form.reportValidity()) return;
  void withBtn(form.querySelector('button'), () => saveProfile(Object.fromEntries(new FormData(form))));
});
$('clearProfile').addEventListener('click', e => {
  void withBtn(e.currentTarget, () => saveProfile(null));
});
$('reserveSimulation').addEventListener('submit', e => {
  e.preventDefault();
  const data = new FormData(e.currentTarget);
  const amount = savingsSimulation(Number(data.get('target')),Number(data.get('saved')),Number(data.get('months')));
  $('reserveResult').textContent = amount === null ? 'Confira a meta, o valor já guardado e o prazo.'
    : amount === 0 ? 'Você já atingiu o valor da meta.' : `Separe ${fmtMoney(amount)} por mês para chegar à meta.`;
});
$('investmentSimulation').addEventListener('submit', e => {
  e.preventDefault();
  const data = new FormData(e.currentTarget);
  const need = Number(data.get('need')), release = Number(data.get('release'));
  $('investmentResult').textContent = (release > need
    ? 'O prazo de resgate deste exemplo é maior que o seu prazo para usar o dinheiro. '
    : 'O prazo de resgate deste exemplo cabe no prazo escolhido. ')
    + 'O valor também pode variar. Se R$ 1.000,00 caírem 5%, passam a R$ 950,00, antes de custos. Exemplo hipotético.';
});
$('memberInviteForm').addEventListener('submit', e => {
  e.preventDefault();
  const form = e.currentTarget;
  const family = $('familia').value, user = activeUser;
  if (!family || !user || !form.reportValidity()) return;
  const email = String(new FormData(form).get('email')).trim();
  $('inviteResult').value = '';
  $('inviteResultLabel').hidden = true;
  $('privacyStatus').textContent = '';
  void withBtn(form.querySelector('button'), async () => {
    try {
      const url = await inviteLink(supabase,family,email,appUrl.href);
      if ($('familia').value !== family || activeUser !== user) return;
      $('inviteResult').value = url;
      $('inviteResultLabel').hidden = false;
      $('inviteResult').focus();
      $('inviteResult').select();
    } catch {
      if ($('familia').value === family && activeUser === user) {
        $('privacyStatus').textContent = 'Não foi possível gerar o link. Confira o e-mail e se você é o responsável da família.';
      }
    }
  });
});
$('btnExportFamily').addEventListener('click', e => withBtn(e.currentTarget, async () => {
  const family = $('familia').value, user = activeUser;
  if (!family || !user) return;
  const [current,preferences] = await Promise.all([loadFamily(supabase,family),readPreferences(supabase,family,user)]);
  if ($('familia').value !== family || activeUser !== user) return;
  const data = exportFamily(current,preferences,$('familia').selectedOptions[0]?.textContent || '');
  const url = URL.createObjectURL(new Blob([JSON.stringify(data,null,2)],{type:'application/json'}));
  const link = document.createElement('a');
  link.href = url;
  link.download = `Minha-Conta-Familia-${hojeLocal()}.json`;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url),1000);
}));
function renderRemoval() {
  $('btnRemoveAccount').disabled = !removalLoaded;
  $('btnRemoveAccount').textContent = removalRequested ? 'Cancelar solicitação de exclusão' : 'Solicitar exclusão da minha conta';
}
async function loadRemoval(user) {
  try {
    const request = await readRemovalRequest(supabase,user);
    if (activeUser !== user) return;
    removalRequested = !!request;
    removalLoaded = true;
    $('removalStatus').textContent = request ? 'Sua solicitação aguarda análise.' : '';
    renderRemoval();
  } catch {
    if (activeUser === user) $('removalStatus').textContent = 'Não foi possível consultar a solicitação de exclusão.';
  }
}
$('btnRemoveAccount').addEventListener('click', async e => {
  const button = e.currentTarget, user = activeUser;
  if (!user || !removalLoaded || button.disabled) return;
  const requested = !removalRequested;
  if (requested && !confirm('Enviar um pedido de exclusão da sua conta para análise?')) return;
  button.disabled = true;
  try {
    await setRemovalRequest(supabase,user,requested);
    if (activeUser !== user) return;
    removalRequested = requested;
    $('removalStatus').textContent = requested ? 'Sua solicitação aguarda análise.' : 'Solicitação cancelada.';
  } catch {
    if (activeUser === user) $('removalStatus').textContent = 'Não foi possível registrar sua opção. Tente novamente.';
  } finally { renderRemoval(); }
});

$('inviteLoginNote').hidden = !pendingInvite;
$('btnRecovery').addEventListener('click', e => withBtn(e.currentTarget, async () => {
  const email = $('loginUser');
  const err = $('loginErr');
  if (!supabase) return;
  if (!email.value.trim() || !email.reportValidity()) {
    err.textContent = 'Informe seu e-mail para receber o link.';
    err.style.display = 'block';
    email.focus();
    return;
  }
  const destination = new URL(appUrl.pathname,appUrl.origin);
  destination.searchParams.set('flow','recover');
  const result = await supabase.auth.resetPasswordForEmail(email.value.trim(),{redirectTo:destination.href});
  err.textContent = result.error ? 'Não foi possível solicitar o link. Tente novamente mais tarde.'
    : 'Se o e-mail estiver cadastrado, você receberá um link para redefinir a senha.';
  err.style.display = 'block';
}));
const recoveryDialog = $('recoveryDialog');
async function finishRecovery() {
  await supabase.auth.signOut({scope:'local'});
  window.location.replace(appUrl.origin+appUrl.pathname);
}
$('leaveRecovery').addEventListener('click', e => withBtn(e.currentTarget,finishRecovery));
recoveryDialog.addEventListener('cancel', e => e.preventDefault());
$('recoveryForm').addEventListener('submit', e => {
  e.preventDefault();
  const form = e.currentTarget;
  if (!form.reportValidity()) return;
  const data = new FormData(form);
  if (data.get('password') !== data.get('confirmation')) {
    $('recoveryStatus').textContent = 'As senhas são diferentes.';
    return;
  }
  void withBtn(form.querySelector('button'),async () => {
    const {error} = await supabase.auth.updateUser({password:String(data.get('password'))});
    if (error) {
      $('recoveryStatus').textContent = 'Não foi possível mudar a senha. Confira os requisitos ou solicite um novo link.';
      return;
    }
    form.reset();
    $('recoveryStatus').textContent = 'Senha alterada. Voltando ao login…';
    await finishRecovery();
  });
});


/* ================= TAREFAS DA FAMÍLIA ================= */
let taskRequest = 0;
async function loadTasks() {
  const family = $('familia').value;
  const user = activeUser;
  const version = ++taskRequest;
  if (!family || !user) return;
  const result = await supabase.from('family_tasks').select('id,assignee,title,due_date,done')
    .eq('household_id',family).order('due_date').order('id');
  if (version !== taskRequest || family !== $('familia').value || user !== activeUser) return;
  if (result.error) return showMsg('error','Não foi possível carregar as tarefas.');
  const month = $('taskMonth').value;
  $('taskTable').innerHTML = tbl(['Data','Pessoa','Tarefa','Situação',''],
    result.data.filter(task => task.due_date.startsWith(month)).map(task =>
      `<tr><td>${formatDate(task.due_date)}</td><td>${esc(task.assignee)}</td><td>${esc(task.title)}</td>
       <td><button type="button" class="pill ${task.done ? 'ok' : 'no'}" data-task-toggle="${task.id}" data-done="${task.done}">
       ${task.done ? 'Concluída · desfazer' : 'Marcar como concluída'}</button></td>
       <td><button type="button" class="btn-mini" data-task-delete="${task.id}">Excluir</button></td></tr>`),
    'Nenhuma tarefa neste mês.');
}
$('taskMonth').addEventListener('change',loadTasks);
$('taskForm').addEventListener('submit', e => {
  e.preventDefault();
  const form = e.currentTarget, family = $('familia').value, user = activeUser;
  if (!family || !user || !form.reportValidity()) return;
  const data = new FormData(form);
  const assignee = String(data.get('assignee')).trim(), title = String(data.get('title')).trim();
  if (!assignee || !title) return showMsg('error','Informe a pessoa e a tarefa.');
  void withBtn(form.querySelector('button'), async () => {
    const result = await supabase.from('family_tasks').insert({household_id:family,assignee,title,due_date:data.get('due_date')});
    if (family !== $('familia').value || user !== activeUser) return;
    if (result.error) return showMsg('error','Não foi possível salvar a tarefa.');
    $('taskMonth').value = String(data.get('due_date')).slice(0,7);
    form.elements.title.value = '';
    await loadTasks();
    showMsg('success','Tarefa adicionada.',true);
  });
});
$('taskTable').addEventListener('click', e => {
  const button = e.target.closest('[data-task-toggle], [data-task-delete]');
  if (!button) return;
  const family = $('familia').value, user = activeUser;
  const id = button.dataset.taskToggle || button.dataset.taskDelete;
  if (button.dataset.taskDelete && !confirm('Excluir esta tarefa?')) return;
  void withBtn(button, async () => {
    const query = button.dataset.taskDelete ? supabase.from('family_tasks').delete()
      : supabase.from('family_tasks').update({done:button.dataset.done !== 'true'});
    const result = await query.eq('household_id',family).eq('id',id).select('id').single();
    if (family !== $('familia').value || user !== activeUser) return;
    if (result.error) return showMsg('error','Não foi possível atualizar a tarefa.');
    await loadTasks();
    showMsg('success','Tarefa atualizada.',true);
  });
});

/* ================= BOOT ================= */
if (supabase) {
  supabase.auth.onAuthStateChange((event, session) => {
    if (recoverLink) {
      if (event === 'PASSWORD_RECOVERY' && session && !recoveryDialog.open) recoveryDialog.showModal();
      else if (event === 'INITIAL_SESSION' && !recoveryDialog.open) {
        $('loginErr').textContent = 'O link de recuperação é inválido ou expirou. Solicite outro.';
        $('loginErr').style.display = 'block';
        history.replaceState(null,'',appUrl.pathname);
      }
      if (recoveryDialog.open || event === 'PASSWORD_RECOVERY' || event === 'INITIAL_SESSION') return;
    }
    setTimeout(() => void updateSession(session?.user),0);
  });
} else {
  $('loginErr').textContent = 'Configure o Supabase conforme o README.';
  $('loginErr').style.display = 'block';
}
