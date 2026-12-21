/* Radar IA Labs — área de trabalho portátil, sem backend ou publicação. */
export const WORKSPACE_KEYS = Object.freeze([
  "radarialabs.triage.v1",
  "radarialabs.review.v1",
  "radarialabs.decisions.v1"
]);
export const BACKUP_FORMAT = "radarialabs-workspace-v1";
const MAX_BYTES = 2 * 1024 * 1024;
const TRIAGE_STATES = new Set(["pending","selected","discarded"]);
const EDITORIAL_STATES = new Set(["under_review","approved","rejected"]);

export function validateWorkspace(doc) {
  if (!doc || typeof doc !== "object" || Array.isArray(doc) ||
    doc.format !== BACKUP_FORMAT || doc.version !== 1 ||
    typeof doc.exported_at !== "string" || Number.isNaN(Date.parse(doc.exported_at)) ||
    doc.publication_enabled !== false || !doc.data ||
    typeof doc.data !== "object" || Array.isArray(doc.data)) {
    throw new Error("Este arquivo não é um backup válido do Radar IA Labs.");
  }
  if (Object.keys(doc.data).some(key => !WORKSPACE_KEYS.includes(key))) {
    throw new Error("O pacote contém campos não reconhecidos.");
  }
  const triage = doc.data[WORKSPACE_KEYS[0]];
  if (triage !== undefined && (!triage || triage.version !== 1 || !Array.isArray(triage.items) ||
    triage.items.length > 500 || triage.items.some(i => !i || typeof i.id !== "string" ||
      !TRIAGE_STATES.has(i.triage) || typeof i.title !== "string"))) {
    throw new Error("A triagem do backup é inválida.");
  }
  const review = doc.data[WORKSPACE_KEYS[1]];
  if (review !== undefined && (!review || review.version !== 1 ||
    !Array.isArray(review.candidates) || review.candidates.length > 500 ||
    !Array.isArray(review.analyses) || review.analyses.length > 1000 ||
    !Array.isArray(review.decisions) || review.decisions.length > 2000 ||
    review.candidates.some(i => !i || typeof i.id !== "string") ||
    review.analyses.some(i => !i || typeof i.candidate_id !== "string" || !["chatgpt","claude"].includes(i.provider)) ||
    review.decisions.some(i => !i || typeof i.candidate_id !== "string" || !EDITORIAL_STATES.has(i.decision)))) {
    throw new Error("Os registros editoriais do backup são inválidos.");
  }
  const demo = doc.data[WORKSPACE_KEYS[2]];
  if (demo !== undefined && (!Array.isArray(demo) || demo.length > 2000 ||
    demo.some(i => !i || typeof i.candidate_id !== "string" || !EDITORIAL_STATES.has(i.decision)))) {
    throw new Error("O histórico demonstrativo do backup é inválido.");
  }
  return doc;
}

export function makeWorkspace(getItem, exportedAt = new Date().toISOString()) {
  const data = {};
  for (const key of WORKSPACE_KEYS) {
    const raw = getItem(key);
    if (raw !== null && raw !== undefined) {
      try { data[key] = JSON.parse(raw); }
      catch { throw new Error("Dados locais inválidos em " + key + ". Faça uma cópia manual antes de limpar."); }
    }
  }
  return validateWorkspace({
    format: BACKUP_FORMAT, version: 1, exported_at: exportedAt,
    publication_enabled: false, data
  });
}

export function storagePlan(doc) {
  const source = validateWorkspace(doc);
  const plan = [];
  for (const key of WORKSPACE_KEYS) {
    if (Object.hasOwn(source.data,key)) plan.push({key,value:JSON.stringify(source.data[key])});
  }
  if (!plan.length) throw new Error("O arquivo não contém registros para restaurar.");
  return plan;
}

function download(filename, contents) {
  const url = URL.createObjectURL(new Blob([contents],{type:"application/json"}));
  const link = document.createElement("a");
  link.href=url; link.download=filename; document.body.append(link); link.click();link.remove();
  setTimeout(()=>URL.revokeObjectURL(url),1500);
}

export function initWorkspace() {
  const get = id => document.getElementById(id);
  const save = get("workspace-backup-save");
  const restore = get("workspace-backup-restore");
  const picker = get("workspace-backup-file");
  const status = get("workspace-backup-status");
  const indicator = get("workspace-backup-indicator");
  if (![save,restore,picker,status,indicator].every(Boolean)) return;
  const refresh = () => {
    let count=0,reviewed=0,decided=0;
    try {
      count = JSON.parse(localStorage.getItem(WORKSPACE_KEYS[0]) || '{"items":[]}').items?.length || 0;
      const review = JSON.parse(localStorage.getItem(WORKSPACE_KEYS[1]) || '{"candidates":[],"decisions":[]}');
      reviewed = review.candidates?.length || 0;
      decided = review.decisions?.length || 0;
    } catch { indicator.textContent="Não foi possível consultar os dados locais.";return; }
    indicator.textContent=count+" candidatos em triagem · "+reviewed+" selecionados em análise · "+decided+" decisões registradas. Armazenamento apenas neste navegador.";
  };
  save.addEventListener("click",() => {
    try {
      const data=makeWorkspace(key=>localStorage.getItem(key));
      const json=JSON.stringify(data,null,2)+"\n";
      if (new Blob([json]).size > MAX_BYTES) throw new Error("Backup superior a 2 MB; exporte os dados por etapa.");
      download("radarialabs-backup-"+new Date().toISOString().slice(0,10)+".json",json);
      status.textContent="Backup baixado. Guarde o arquivo em local privado. Nada foi enviado à internet.";
    } catch(err){status.textContent="Falha ao gerar backup: "+err.message;}
  });
  restore.addEventListener("click",async() => {
    const file=picker.files?.[0];
    if(!file){status.textContent="Escolha primeiro seu arquivo de backup JSON.";return;}
    if(file.size > MAX_BYTES){status.textContent="Arquivo acima de 2 MB.";return;}
    try {
      const data=JSON.parse(await file.text());
      const plan=storagePlan(data);
      const question="Restaurar este backup? A operação substituirá os registros existentes neste navegador. Exporte seu trabalho atual antes de continuar.";
      if (!window.confirm(question)) return;
      const previous=plan.map(({key})=>({key,value:localStorage.getItem(key)}));
      try {
        for(const {key,value} of plan)localStorage.setItem(key,value);
      } catch(error) {
        for(const {key,value} of previous) {
          if(value===null)localStorage.removeItem(key);
          else localStorage.setItem(key,value);
        }
        throw error;
      }
      status.textContent="Backup restaurado. Recarregando o painel para mostrar seus registros.";
      window.location.reload();
    } catch(error){status.textContent="Restauração não realizada: "+error.message;}
  });
  window.addEventListener("storage",refresh);
  refresh();
}
