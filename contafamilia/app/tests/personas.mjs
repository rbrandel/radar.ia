import { chromium } from 'playwright-core';
import assert from 'node:assert/strict';
import { createServer } from 'vite';

const fixtureOrigin = 'https://pilot.example.test';
process.env.VITE_SUPABASE_URL = fixtureOrigin;
process.env.VITE_SUPABASE_PUBLISHABLE_KEY = 'sb_publishable_fixture';
const server = await createServer({server:{host:'127.0.0.1',port:0},configFile:false});
await server.listen();

const browser = await chromium.launch({executablePath:process.env.MCF_TEST_BROWSER || '/usr/bin/chromium',headless:true,args:['--no-sandbox']});
const root='http://127.0.0.1:' + server.httpServer.address().port;
const household='10000000-0000-4000-8000-000000000601';
const user='00000000-0000-4000-8000-000000000601';
const token='00000000-0000-4000-8000-000000000699';
const account='20000000-0000-4000-8000-000000000601';
const card='20000000-0000-4000-8000-000000000602';
const statement='30000000-0000-4000-8000-000000000601';
const januaryBudget=[
  {id:'b1',month:'2026-12-01',kind:'income',label:'Renda',category:'Renda',amount_cents:650000},
  {id:'b2',month:'2026-12-01',kind:'expense',label:'Aluguel',category:'Moradia',amount_cents:180000},
  {id:'b3',month:'2027-01-01',kind:'income',label:'Renda',category:'Renda',amount_cents:650000},
];
function tx(id,kind,description,amount_cents,occurred_on,extras={}) {
  return {id,kind,description,amount_cents,occurred_on,account_id:account,paid:false,category:null,...extras};
}
const income = value => tx('salary','income','Renda mensal',value,'2026-12-01',{paid:true,category:'Receita recebida'});
const localNow=new Date('2026-12-01T15:00:00.000Z');
const fixtureJwt=[{alg:'HS256',typ:'JWT'},{sub:user,role:'authenticated',exp:2000000000},'fixture']
  .map(p => Buffer.from(typeof p==='string'?p:JSON.stringify(p)).toString('base64url')).join('.');

async function scenario(width, transactions, run, initialUrl=root) {
  const page = await browser.newPage({viewport:{width,height:800},isMobile:width<450,hasTouch:width<450});
  await page.clock.setFixedTime(localNow);
  page.setDefaultTimeout(8000);
  const errors = [], calls = [];
  const db = {
    households:[{id:household,name:'Família de teste'}],
    accounts:[{id:account,name:'Conta da família',kind:'bank'},{id:card,name:'Nubank Piloto',kind:'card'}],
    transactions, savings_goals:[],
    statements:[{id:statement,due_date:'2026-12-07',paid:false}],
    budget_entries:januaryBudget.map(t=>({...t})), financial_preferences:[], account_removal_requests:[],
  };
  page.on('pageerror',e=>errors.push(e.message));
  await page.route(fixtureOrigin+'/**',async route => {
    const req=route.request(), method=req.method(), url=new URL(req.url());
    const endpoint=url.pathname.split('/').at(-1);
    const headers={'access-control-allow-origin':'*','access-control-allow-methods':'*',
      'access-control-allow-headers':'*','access-control-expose-headers':'content-range'};
    const done=(json,status=200)=>route.fulfill({status,headers,json});
    if (method==='OPTIONS') return route.fulfill({status:204,headers});
    const body = req.postDataJSON();
    calls.push({method,endpoint,body,url});
    if (endpoint==='token') return done({access_token:fixtureJwt,refresh_token:'fixture-refresh',expires_in:86400,token_type:'bearer',
      user:{id:user,email:'piloto@example.test',aud:'authenticated',role:'authenticated',app_metadata:{},user_metadata:{}}});
    if (endpoint==='logout' || endpoint==='recover') return done({});
    if (endpoint==='create_household_invite') return done(token);
    if (endpoint==='accept_household_invite') return done(household);
    if (endpoint==='save_budget_draft') return done(body.entries.length);
    const rows=db[endpoint];
    if (!rows) return done({message:'Rota simulada inexistente: '+endpoint},404);
    if (method==='GET') return done(rows);
    if (method==='POST') {
      if (endpoint==='financial_preferences' || endpoint==='account_removal_requests') {
        db[endpoint]=[{...body,requested_at:'2026-12-01T12:00:00Z'}];
        return done([]);
      }
      return done([]);
    }
    if (method==='DELETE') { db[endpoint]=[]; return done([]); }
    if (method==='PATCH') {
      const id=url.searchParams.get('id')?.replace(/^eq\./,'');
      const row=rows.find(t=>t.id===id);
      if (!row) return done({message:'Registro ausente'},404);
      Object.assign(row,body);
      return done({id});
    }
    return done({});
  });
  await page.goto(initialUrl);
  await page.locator('#loginUser').fill('piloto@example.test');
  await page.locator('#loginPass').fill('senha-fixture');
  await page.getByRole('button',{name:'Entrar',exact:true}).click();
  await page.locator('#kpiRow').getByText('Recebido no mês').waitFor();
  const before=await page.evaluate(()=>document.documentElement.scrollWidth <= window.innerWidth+1);
  await run({page,calls,db});
  assert.deepEqual(errors,[]);
  assert.equal(before,true,`Home tem rolagem horizontal em ${width}px`);
  await page.close();
}

const steps = {};
try {
  await scenario(320,[income(520000),tx('luz','expense','Conta de luz',18000,'2026-12-04')],
    async ({page,calls})=>{
      const found=page.locator('#upcomingBills').getByText('Conta de luz',{exact:true});
      await found.waitFor();
      const button=page.getByRole('button',{name:'Abrir despesas para conferir'});
      await button.focus(); await page.keyboard.press('Enter');
      await page.locator('#tab-despesas').waitFor();
      const focused=await page.evaluate(()=>document.activeElement?.id);
      assert.equal(focused,'despMesFiltro');
      const pay=page.locator('#despesasTable').getByRole('button',{name:'Marcar como pago'});
      await pay.focus(); await page.keyboard.press('Enter');
      await page.locator('#despesasTable').getByRole('button',{name:'Pago · desfazer'}).waitFor();
      assert.equal(calls.find(r=>r.method==='PATCH' && r.endpoint==='transactions').body.paid,true);
      assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth <= window.innerWidth+1),true);
      steps.sonia='320px, encontrou vencimento, abriu despesas e deu baixa pelo teclado';
    });
  await scenario(390,[income(780000),tx('purchase','expense','Compra Teste - Parcela 1/2',42000,'2026-12-02',{account_id:card,statement_id:statement})],
    async ({page,calls})=>{
      await page.getByText('Gráficos e resumo do mês',{exact:true}).click();
      await page.getByText('Ver tabela dos 12 meses',{exact:true}).click();
      assert.equal(await page.locator('#forecastChartTable tbody tr').count(),12);
      assert.match(await page.locator('#forecastNote').textContent(),/parcelas conhecidas diminuem/i);
      await page.getByRole('button',{name:'Conferir valores no planejamento'}).click();
      await page.locator('#budgetYear').fill('2027'); await page.locator('#budgetYear').dispatchEvent('change');
      await page.locator('#budgetMonth').selectOption('0');
      await page.getByText('Sugerir valores para este mês',{exact:true}).click();
      await page.getByRole('button',{name:'Copiar mês anterior'}).click();
      assert.match(await page.locator('#suggestionTarget').textContent(),/Janeiro de 2027/);
      const amount=page.getByRole('spinbutton',{name:'Valor de Aluguel'});
      await amount.fill('1700');
      await page.getByRole('button',{name:'Revisar sugestões escolhidas'}).click();
      await page.getByRole('button',{name:'Salvar previsões'}).click();
      await page.locator('#budgetReviewDialog').waitFor({state:'hidden'});
      const row=calls.find(r=>r.endpoint==='save_budget_draft').body.entries;
      assert.deepEqual(row.map(r=>[r.label,r.month,r.amount_cents]),[['Aluguel','2027-01-01',170000]]);
      steps.lucas='390px, conferiu 12 meses, ajustou aluguel, preservou previsão existente';
    });
  await scenario(1280,[income(650000),tx('d1','expense','Mercado',63000,'2026-11-10',{category:'Mercado'}),tx('d2','expense','Mercado',57000,'2026-10-10',{category:'Mercado'})],
    async ({page,calls})=>{
      await page.getByRole('button',{name:'Planejamento',exact:true}).click();
      await page.getByText('Sugerir valores para este mês',{exact:true}).click();
      await page.locator('#historyCompleteMonth').fill('2026-11');
      await page.getByRole('button',{name:'Sugerir pelo histórico'}).click();
      const suggestion=page.getByRole('spinbutton',{name:'Valor de Mercado'});
      await suggestion.waitFor();
      assert.equal(await suggestion.inputValue(),'600.00');
      await page.getByRole('checkbox',{name:/Mercado/}).uncheck();
      await page.getByRole('button',{name:'Revisar sugestões escolhidas'}).click();
      assert.match(await page.locator('#suggestionStatus').textContent(),/pelo menos uma sugestão/);
      await page.getByRole('button',{name:'Dicas e metas',exact:true}).click();
      await page.locator('#profileForm select[name=income]').selectOption('variavel');
      await page.locator('#profileForm select[name=reserve]').selectOption('nao');
      await page.locator('#profileForm select[name=priority]').selectOption('reserva');
      await page.getByRole('button',{name:'Salvar minhas respostas'}).click();
      await page.locator('#profileStatus').getByText('Respostas salvas.').waitFor();
      assert.match(await page.locator('#profileActions').textContent(),/renda variável/);
      await page.locator('#reserveSimulation input[name=target]').fill('1200');
      await page.locator('#reserveSimulation input[name=months]').fill('6');
      await page.getByRole('button',{name:'Calcular',exact:true}).click();
      assert.match(await page.locator('#reserveResult').textContent(),/200,00/);
      await page.getByText('Simular prazo de resgate e risco',{exact:true}).click();
      await page.locator('#investmentSimulation select[name=release]').selectOption('90');
      await page.getByRole('button',{name:'Comparar prazos'}).click();
      assert.match(await page.locator('#investmentResult').textContent(),/prazo de resgate deste exemplo é maior/);
      await page.getByRole('button',{name:'Apagar respostas'}).click();
      await page.locator('#profileStatus').getByText('Respostas apagadas.').waitFor();
      await page.getByRole('button',{name:'Acesso e dados',exact:true}).click();
      await page.locator('#memberInviteForm input').fill('pessoa@example.test');
      await page.getByRole('button',{name:'Gerar link'}).click();
      await page.locator('#inviteResult').waitFor();
      assert.match(await page.locator('#inviteResult').inputValue(),/#convite=/);
      const download=page.waitForEvent('download');
      await page.getByRole('button',{name:/Baixar dados da família/}).click();
      assert.match((await download).suggestedFilename(),/Minha-Conta-Familia.*\.json/);
      page.on('dialog',dialog=>dialog.accept());
      await page.getByRole('button',{name:'Solicitar exclusão da minha conta'}).click();
      await page.getByRole('button',{name:'Cancelar solicitação de exclusão'}).click();
      await page.locator('#removalStatus').getByText('Solicitação cancelada.').waitFor();
      assert.ok(calls.some(r=>r.method==='DELETE'&&r.endpoint==='account_removal_requests'));
      await page.getByRole('button',{name:'Sair',exact:true}).click();
      await page.locator('#loginUser').fill('piloto@example.test');
      await page.getByRole('button',{name:'Esqueci minha senha'}).click();
      await page.locator('#loginErr').getByText(/receberá um link/).waitFor();
      assert.match(calls.find(r=>r.endpoint==='recover').url.searchParams.get('redirect_to'),/flow=recover/);
      steps.marina='1280px, fez o diagnóstico, simulou reserva e testou acesso, dados e recuperação';
    });
  console.log(JSON.stringify(steps,null,2));
} finally {
  await browser.close();
  await server.close();
}
