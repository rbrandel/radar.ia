/* Etapa 2.2: análises reais importadas manualmente; sem rede, sem publicação. */
const KEY = "radarialabs.review.v1";
const MAX_BYTES = 1024 * 1024;
const MAX_ITEMS = 500;
const CRITERIA = {impacto:35, aplicabilidade:30, evidencia:25, novidade:10};
const STATES = new Set(["collected","under_review","approved","rejected"]);
const DECISIONS = {under_review:"Solicitar complemento",approved:"Aprovar para pauta",rejected:"Rejeitar"};

function assert(condition, message) { if (!condition) throw Error(message); }
function safeURL(raw) {
  const u = new URL(raw);
  assert(u.protocol==="https:" && !u.username && !u.password && u.hostname, "URL HTTPS inválida.");
  return u.href;
}
function element(tag,text,className) {
  const node=document.createElement(tag);
  if(text!==undefined)node.textContent=text;
  if(className)node.className=className;
  return node;
}
function loadState() {
  try {
    const v=JSON.parse(localStorage.getItem(KEY)||"null");
    if(v?.version===1 && Array.isArray(v.candidates) && v.candidates.length<=MAX_ITEMS &&
      Array.isArray(v.analyses) && v.analyses.length<=MAX_ITEMS*2 && Array.isArray(v.decisions))return v;
  } catch {}
  return {version:1,candidates:[],analyses:[],decisions:[]};
}
function persist(state,notice) {
  try{localStorage.setItem(KEY,JSON.stringify(state));notice.textContent="Registros salvos apenas neste navegador. Exporte para manter uma cópia.";}
  catch{notice.textContent="Armazenamento local indisponível. Exporte os dados antes de sair.";}
}
function download(data,name) {
  const u=URL.createObjectURL(new Blob([JSON.stringify(data,null,2)+"\n"],{type:"application/json"}));
  const a=element("a");a.href=u;a.download=name;document.body.append(a);a.click();a.remove();
  setTimeout(()=>URL.revokeObjectURL(u),1000);
}
function validDate(s){return /^\d{4}-\d{2}-\d{2}$/.test(s) && !Number.isNaN(Date.parse(s)) && new Date(s).toISOString().slice(0,10)===s;}
export function parseSelected(doc) {
  assert(doc && !Array.isArray(doc) && doc.sample_only===false && Array.isArray(doc.candidates),"Importe o JSON exportado pela triagem (sample_only: false).");
  assert(doc.candidates.length>0 && doc.candidates.length<=MAX_ITEMS,"Lote vazio ou acima de 500 candidatos.");
  const ids=new Set(),urls=new Set();
  return doc.candidates.map((c,i)=>{
    assert(c && typeof c==="object" && !Array.isArray(c),"Candidato inválido: "+(i+1));
    for(const key of ["id","title","source_url","source_type","published_on","status"])assert(typeof c[key]==="string" && c[key].trim(),"Campo inválido "+key+" no candidato "+(i+1));
    assert(c.status==="under_review","O lote precisa conter apenas selecionados em revisão.");
    assert(["primary","secondary"].includes(c.source_type) && validDate(c.published_on),"Fonte ou data inválida.");
    const url=safeURL(c.source_url);
    assert(c.id.length<=120 && c.title.length<=250 && url.length<=2000,"Campo acima do limite.");
    assert(!ids.has(c.id) && !urls.has(url),"IDs ou URLs duplicados no lote.");
    for(const k of ["category","summary","notes"])assert(c[k]===undefined||typeof c[k]==="string","Campo descritivo inválido.");
    ids.add(c.id);urls.add(url);
    return {id:c.id,title:c.title,source_url:url,source_type:c.source_type,published_on:c.published_on,status:"under_review",category:(c.category||"Não classificado").slice(0,120),summary:(c.summary||"").slice(0,2000),notes:(c.notes||"").slice(0,1000)};
  });
}
export function parseAnalyses(data,provider,validIds) {
  assert(Array.isArray(data) && data.length>0 && data.length<=MAX_ITEMS,"A análise deve ser um array JSON não vazio.");
  const seen=new Set();
  return data.map((a,i)=>{
    assert(a && typeof a==="object" && !Array.isArray(a),"Análise inválida: "+(i+1));
    const keys=["candidate_id","provider","summary","verification","recommendation","scores","evidence"];
    assert(keys.every(k=>Object.hasOwn(a,k)) && Object.keys(a).every(k=>keys.includes(k)),"Estrutura de análise incorreta: "+(i+1));
    assert(typeof a.candidate_id==="string" && validIds.has(a.candidate_id),"ID de candidato desconhecido.");
    assert(!seen.has(a.candidate_id),"Análise duplicada para o mesmo candidato.");
    seen.add(a.candidate_id);
    assert(a.provider===provider,"Provedor divergente: esperado "+provider);
    assert(typeof a.summary==="string" && a.summary.trim() && a.summary.length<=5000,"Resumo inválido.");
    assert(["nao_verificado","parcial","verificado"].includes(a.verification),"Verificação inválida.");
    assert(["acompanhar","testar","descartar","verificar"].includes(a.recommendation),"Recomendação inválida.");
    assert(a.scores && typeof a.scores==="object" && !Array.isArray(a.scores) &&
      Object.keys(a.scores).length===4 && Object.keys(CRITERIA).every(k=>Number.isInteger(a.scores[k]) && a.scores[k]>=0 && a.scores[k]<=5),"Notas fora da rubrica 0–5.");
    assert(Array.isArray(a.evidence) && a.evidence.length<=30,"Lista de evidências inválida.");
    const evidence=a.evidence.map(e=>{assert(typeof e==="string","URL de evidência inválida.");return safeURL(e);});
    return {candidate_id:a.candidate_id,provider,summary:a.summary,verification:a.verification,recommendation:a.recommendation,scores:{...a.scores},evidence};
  });
}
export function compare(chatgpt,claude){
  if(!chatgpt||!claude)return null;
  const keys=[...Object.keys(CRITERIA),"verification","recommendation"];
  const consensus=[],divergences=[];
  for(const key of keys){
    const left=key in CRITERIA?chatgpt.scores[key]:chatgpt[key],right=key in CRITERIA?claude.scores[key]:claude[key];
    (left===right?consensus:divergences).push({field:key,chatgpt:left,claude:right});
  }
  const weighted=Object.entries(CRITERIA).reduce((acc,[k,w])=>acc+w*(chatgpt.scores[k]+claude.scores[k]),0);
  return {score:Math.floor((weighted+5)/10),consensus,divergences};
}
async function readFile(input){
  const file=input.files?.[0];
  assert(file && file.size<=MAX_BYTES,"Selecione um JSON de até 1 MB.");
  return JSON.parse(await file.text());
}
export function initRealWorkflow(){
  const id=x=>document.getElementById(x);
  const batch=id("review-batch"),chat=id("review-chatgpt"),claude=id("review-claude"),
    status=id("review-status"),cards=id("review-cards"),counts=id("review-counts");
  if(![batch,chat,claude,status,cards,counts].every(Boolean))return;
  const state=loadState();
  const selectedIds=()=>new Set(state.candidates.map(c=>c.id));
  const analyze=provider=>new Map(state.analyses.filter(a=>a.provider===provider).map(a=>[a.candidate_id,a]));
  function render(){
    const cm=analyze("chatgpt"),lm=analyze("claude"),completed=state.candidates.filter(c=>cm.has(c.id)&&lm.has(c.id)).length;
    counts.textContent=state.candidates.length+" selecionados · "+cm.size+" com ChatGPT · "+lm.size+" com Claude · "+completed+" comparados · "+state.decisions.length+" decisões registradas";
    id("review-export").disabled=!state.decisions.length;
    id("review-export-batch").disabled=!state.candidates.length;
    cards.replaceChildren();
    for(const c of state.candidates){
      const a=cm.get(c.id),b=lm.get(c.id),comparison=compare(a,b);
      const card=element("article",undefined,"panel");
      card.append(element("h3",c.title),element("p",c.category+" · "+c.published_on+" · "+(comparison?comparison.score+"/100":"Aguardando análises"),"meta"));
      const link=element("a","Fonte do candidato");link.href=c.source_url;link.target="_blank";link.rel="noopener noreferrer";card.append(link,element("p",c.summary||"Sem resumo."));
      const models=element("div",undefined,"models");
      for(const [label,analysis] of [["ChatGPT",a],["Claude",b]]){
        const m=element("div",undefined,"model");
        m.append(element("h4",label));
        if(analysis){
          m.append(element("p",analysis.summary),element("p","Verificação: "+analysis.verification+" · Recomendação: "+analysis.recommendation,"meta"));
          for(const evidence of analysis.evidence){
            const li=element("a",evidence);li.href=evidence;li.target="_blank";li.rel="noopener noreferrer";m.append(li,element("div"));
          }
        }else m.append(element("p","Aguardando importação.","muted"));
        models.append(m);
      }
      card.append(models);
      if(comparison){
        for(const [label,values] of [["Consensos",comparison.consensus],["Divergências",comparison.divergences]]){
          const box=element("div",undefined,"findings");box.append(element("h4",label));
          if(!values.length)box.append(element("p","Nenhum.","muted"));
          for(const v of values)box.append(element("p",v.field+": ChatGPT "+v.chatgpt+" | Claude "+v.claude,"meta"));
          card.append(box);
        }
        const prior=state.decisions.filter(d=>d.candidate_id===c.id).at(-1);
        const form=element("form");
        const choice=element("select");
        for(const [v,label] of Object.entries(DECISIONS)){const opt=element("option",label);opt.value=v;choice.append(opt);}
        if(prior)choice.value=prior.decision;
        const note=element("textarea");note.placeholder="Justificativa obrigatória (mínimo de 8 caracteres)";note.maxLength=500;note.rows=2;note.value=prior?.note||"";
        const button=element("button","Registrar decisão");button.type="submit";
        form.append(choice,note,button);
        if(prior)form.append(element("p","Última decisão: "+DECISIONS[prior.decision]+" · "+prior.at,"meta"));
        form.addEventListener("submit",event=>{
          event.preventDefault();
          if(note.value.trim().length<8){status.textContent="Descreva a justificativa com pelo menos 8 caracteres.";return;}
          state.decisions.push({candidate_id:c.id,decision:choice.value,note:note.value.trim(),at:new Date().toISOString()});
          persist(state,status);render();
        });
        card.append(form);
      }else card.append(element("p","A decisão final fica disponível após importar ambas as análises.","muted"));
      cards.append(card);
    }
    if(!state.candidates.length)cards.append(element("p","Importe primeiro um lote selecionado na etapa anterior.","muted"));
  }
  id("review-load-batch").addEventListener("click",async()=>{
    try{
      const incoming=parseSelected(await readFile(batch));
      if(state.candidates.length && !window.confirm("Substituir a seleção atual? As análises e decisões da sessão serão reiniciadas. Exporte antes."))return;
      state.candidates=incoming;state.analyses=[];state.decisions=[];
      persist(state,status);status.textContent="Seleção importada: "+incoming.length+" notícias. Envie o mesmo JSON aos dois modelos, independentemente.";render();
    }catch(e){status.textContent="Importação recusada: "+e.message;}
  });
  for(const [provider,input,button] of [["chatgpt",chat,"review-load-chatgpt"],["claude",claude,"review-load-claude"]]){
    id(button).addEventListener("click",async()=>{
      try{
        assert(state.candidates.length,"Importe antes os candidatos selecionados.");
        const incoming=parseAnalyses(await readFile(input),provider,selectedIds());
        if(state.analyses.some(a=>a.provider===provider) && !window.confirm("Substituir as análises anteriores de "+provider+"? As decisões serão reiniciadas."))return;
        state.analyses=state.analyses.filter(a=>a.provider!==provider).concat(incoming);
        state.decisions=[];
        persist(state,status);status.textContent=incoming.length+" análises de "+provider+" importadas. Nenhuma notícia foi publicada.";render();
      }catch(e){status.textContent="Análise recusada: "+e.message;}
    });
  }
  id("review-export-batch").addEventListener("click",()=>{
    if(!state.candidates.length)return;
    download({sample_only:false,candidates:state.candidates},"radarialabs-candidatos-para-analise.json");
  });
  id("review-export").addEventListener("click",()=>{
    if(!state.decisions.length)return;
    download({schema_version:1,exported_at:new Date().toISOString(),publication_enabled:false,candidates:state.candidates,analyses:state.analyses,decisions:state.decisions},"radarialabs-curadoria-"+new Date().toISOString().slice(0,10)+".json");
    status.textContent="Histórico exportado como arquivo local; nenhuma publicação ocorreu.";
  });
  id("review-reset").addEventListener("click",()=>{
    if(!window.confirm("Limpar seleção, análises e decisões locais desta etapa? Faça uma exportação antes."))return;
    state.candidates=[];state.analyses=[];state.decisions=[];persist(state,status);render();
  });
  window.addEventListener("storage",event=>{if(event.key===KEY){const fresh=loadState();Object.assign(state,fresh);render();}});
  render();
}
