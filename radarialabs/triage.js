/* Triagem local do Radar IA Labs. Nenhuma chamada de API ou publicação. */
const STORAGE = "radarialabs.triage.v1";
const MAX_BYTES = 1024 * 1024;
const MAX_ITEMS = 500;
const VALID_STATES = new Set(["collected", "under_review", "approved", "rejected"]);
const escapeName = (name) => String(name || "").slice(0, 90);

export function inspectBatch(doc) {
  if (!doc || typeof doc !== "object" || Array.isArray(doc) || typeof doc.sample_only !== "boolean" || !Array.isArray(doc.candidates)) {
    throw new Error("O JSON deve conter sample_only (booleano) e candidates (lista).");
  }
  if (doc.sample_only) throw new Error("Este arquivo é demonstrativo. Importe um lote real com sample_only: false.");
  if (!doc.candidates.length) throw new Error("O lote está vazio.");
  if (doc.candidates.length > MAX_ITEMS) throw new Error("O lote excede o limite de 500 candidatos.");
  const seenIds = new Set();
  const seenUrls = new Set();
  const items = [];
  let duplicates = 0;
  for (const [i, c] of doc.candidates.entries()) {
    if (!c || typeof c !== "object" || Array.isArray(c)) throw new Error("Candidato " + (i + 1) + " inválido.");
    const required = ["id", "title", "source_url", "source_type", "published_on", "status"];
    for (const key of required) if (typeof c[key] !== "string" || !c[key].trim()) throw new Error("Candidato " + (i + 1) + " sem campo válido: " + key);
    if (!["primary", "secondary"].includes(c.source_type) || !VALID_STATES.has(c.status)) throw new Error("Tipo de fonte ou status inválido no candidato " + (i + 1));
    if (!/^\d{4}-\d{2}-\d{2}$/.test(c.published_on) || Number.isNaN(Date.parse(c.published_on)) || new Date(c.published_on).toISOString().slice(0, 10) !== c.published_on) throw new Error("Data inválida no candidato " + (i + 1));
    let url;
    try {
      url = new URL(c.source_url);
      if (url.protocol !== "https:" || url.username || url.password || !url.hostname) throw new Error("not https");
    } catch { throw new Error("URL HTTPS inválida no candidato " + (i + 1)); }
    if (c.id.length > 120 || c.title.length > 250 || c.source_url.length > 2000 || (c.summary || "").length > 2000) throw new Error("Campo excede o tamanho máximo no candidato " + (i + 1));
    if (["summary", "category", "notes"].some(k => c[k] !== undefined && typeof c[k] !== "string")) throw new Error("Campos descritivos inválidos no candidato " + (i + 1));
    const id = c.id.trim();
    const canonical = url.origin.toLowerCase() + url.pathname.replace(/\/+$/, "") + url.search;
    if (seenIds.has(id) || seenUrls.has(canonical)) { duplicates++; continue; }
    seenIds.add(id);
    seenUrls.add(canonical);
    items.push({
      id, title: c.title.trim(), source_url: url.href, source_type: c.source_type,
      published_on: c.published_on, status: "collected", category: (c.category || "Não classificado").slice(0, 120),
      summary: (c.summary || "").slice(0, 2000), notes: (c.notes || "").slice(0, 1000)
    });
  }
  return { items, duplicates };
}

function el(tag, value, css) {
  const item = document.createElement(tag);
  if (value !== undefined) item.textContent = value;
  if (css) item.className = css;
  return item;
}
function readState() {
  try {
    const data = JSON.parse(localStorage.getItem(STORAGE) || "null");
    if (!data || data.version !== 1 || !Array.isArray(data.items) || data.items.length > MAX_ITEMS) return {version:1, items:[]};
    return {version:1, items:data.items.filter(i => i && typeof i.id === "string" && ["pending","selected","discarded"].includes(i.triage))};
  } catch { return {version:1, items:[]}; }
}
function persist(state, status) {
  try { localStorage.setItem(STORAGE, JSON.stringify(state)); status.textContent = "Triagem salva neste navegador; não sincronizada com o GitHub."; }
  catch { status.textContent = "Armazenamento indisponível: decisões só nesta sessão. Exporte os selecionados."; }
}
function downloadJSON(doc, filename) {
  const blob = new Blob([JSON.stringify(doc, null, 2) + "\n"], {type:"application/json"});
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  document.body.append(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
function selectedBatch(items) {
  return {
    sample_only: false,
    candidates: items.filter(x => x.triage === "selected").map(({triage, reason, imported_at, ...candidate}) => ({
      ...candidate, status:"under_review", notes: [candidate.notes, "Selecionado na triagem local. Ainda não analisado nem verificado.", reason ? "Justificativa: " + reason : ""].filter(Boolean).join(" ").slice(0, 1000)
    }))
  };
}
export function initTriage() {
  const input = document.getElementById("batch-file");
  const button = document.getElementById("batch-import");
  const feedback = document.getElementById("batch-feedback");
  const list = document.getElementById("triage-list");
  const counts = document.getElementById("triage-counts");
  const exportButton = document.getElementById("triage-export");
  const clearButton = document.getElementById("triage-clear");
  const filter = document.getElementById("triage-filter");
  if (![input, button, feedback, list, counts, exportButton, clearButton, filter].every(Boolean)) return;
  const state = readState();
  function render() {
    const pending=state.items.filter(i=>i.triage==="pending").length;
    const selected=state.items.filter(i=>i.triage==="selected").length;
    const discarded=state.items.filter(i=>i.triage==="discarded").length;
    counts.textContent = state.items.length + " coletados · " + pending + " pendentes · " + selected + " selecionados · " + discarded + " descartados";
    exportButton.disabled = !selected;
    const items=state.items.filter(i=>filter.value==="all" || i.triage===filter.value);
    list.replaceChildren();
    for (const item of items) {
      const card=el("article",undefined,"panel");
      const title=el("h3",item.title);
      const status=el("p",(item.category || "Sem categoria") + " · " + item.published_on + " · " + (item.source_type==="primary"?"Fonte indicada como primária":"Fonte secundária") + " · " + ({pending:"Pendente",selected:"Selecionado",discarded:"Descartado"}[item.triage]),"meta");
      const link=el("a","Ver fonte");
      link.href=item.source_url; link.target="_blank"; link.rel="noopener noreferrer";
      const summary=el("p",item.summary || "Sem resumo fornecido.");
      const reason=el("textarea");
      reason.placeholder="Justificativa opcional da triagem";reason.maxLength=350;reason.rows=2;reason.value=item.reason || "";reason.setAttribute("aria-label","Justificativa para " + item.title);
      const actions=el("div",undefined,"actions");
      for (const [value,label] of [["selected","Selecionar para análise"],["pending","Manter pendente"],["discarded","Descartar"]]) {
        const control=el("button",label);control.type="button";control.disabled=item.triage===value;
        control.addEventListener("click",()=>{item.triage=value;item.reason=reason.value.trim();persist(state,feedback);render();});
        actions.append(control);
      }
      card.append(title,status,link,summary,reason,actions);
      list.append(card);
    }
    if (!items.length) list.append(el("p","Não há candidatos neste filtro.","muted"));
  }
  button.addEventListener("click",async()=>{
    const file=input.files && input.files[0];
    if (!file){feedback.textContent="Escolha um arquivo JSON antes de importar.";return;}
    if(file.size > MAX_BYTES){feedback.textContent="O arquivo ultrapassa 1 MB.";return;}
    try {
      const {items,duplicates}=inspectBatch(JSON.parse(await file.text()));
      const keys=new Set(state.items.map(i=>i.id));
      const urls=new Set(state.items.map(i=>i.source_url));
      let added=0;
      for (const item of items){
        if (keys.has(item.id)||urls.has(item.source_url)) continue;
        if(state.items.length>=MAX_ITEMS) throw new Error("Limite local de 500 itens atingido.");
        state.items.push({...item,triage:"pending",reason:"",imported_at:new Date().toISOString()});
        keys.add(item.id);urls.add(item.source_url);added++;
      }
      persist(state,feedback);
      feedback.textContent="Importação concluída: "+added+" novos, "+(duplicates+items.length-added)+" duplicados ignorados. Dados não enviados à rede.";
      input.value="";
      render();
    } catch(err){feedback.textContent="Importação recusada: "+err.message;}
  });
  filter.addEventListener("change",render);
  exportButton.addEventListener("click",()=>{
    const data=selectedBatch(state.items);
    if(!data.candidates.length)return;
    downloadJSON(data,"radarialabs-selecionados-"+new Date().toISOString().slice(0,10)+".json");
    feedback.textContent="Lote selecionado exportado. Não foi enviado às IAs nem publicado.";
  });
  clearButton.addEventListener("click",()=>{
    if (!state.items.length)return;
    if (!window.confirm("Apagar todos os candidatos e decisões locais da triagem? Exporte antes, se necessário.")) return;
    state.items=[];
    persist(state,feedback);
    render();
  });
  window.addEventListener("storage",(event)=>{
    if(event.key===STORAGE||event.key===null){
      const current=readState();state.items=current.items;render();
    }
  });
  render();
}
