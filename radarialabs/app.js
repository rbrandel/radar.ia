import { initTriage } from "./triage.js";
import { initRealWorkflow } from "./review-workflow.js";
import { initWorkspace } from "./workspace-backup.mjs";
const storageKey = "radarialabs.decisions.v1";
const providers = { chatgpt: "ChatGPT", claude: "Claude" };
const statuses = {
  collected: "Coletada",
  under_review: "Em revisão",
  approved: "Aprovada",
  rejected: "Rejeitada",
};
const values = {
  nao_verificado: "Não verificada",
  parcial: "Parcial",
  verificado: "Verificada",
};
const dateFormat = new Intl.DateTimeFormat("pt-BR", {
  dateStyle: "short", timeStyle: "short", timeZone: "America/Sao_Paulo",
});
const byId = (id) => document.getElementById(id);
const notice = byId("notice");

function element(tag, content, className) {
  const node = document.createElement(tag);
  if (content !== undefined) node.textContent = content;
  if (className) node.className = className;
  return node;
}

async function load(path) {
  const response = await fetch(path);
  if (!response.ok) throw new Error(path);
  return response.json();
}

function readLocal(ids) {
  try {
    const stored = JSON.parse(localStorage.getItem(storageKey) ?? "[]");
    if (!Array.isArray(stored)) throw new Error("Histórico inválido");
    return stored.filter((item) => item && ids.has(item.candidate_id)
      && ["under_review", "approved", "rejected"].includes(item.decision)
      && typeof item.note === "string" && item.note.trim()
      && typeof item.at === "string" && Number.isFinite(Date.parse(item.at)));
  } catch {
    notice.textContent = "O histórico local está indisponível. O painel exibirá os exemplos.";
    return [];
  }
}

function modelCard(name, analysis) {
  const card = element("div", undefined, "model");
  card.append(element("h4", name));
  if (analysis) {
    card.append(element("p", analysis.summary), element("p",
      `Verificação: ${values[analysis.verification]} · Recomendação: ${analysis.recommendation}`, "meta"));
  } else {
    card.append(element("p", "Análise pendente", "muted"));
  }
  return card;
}

function findings(title, items, fields, compare) {
  const block = element("div", undefined, "findings");
  block.append(element("h4", title));
  const list = element("ul");
  for (const item of items) {
    const left = values[item.chatgpt] ?? item.chatgpt;
    const right = values[item.claude] ?? item.claude;
    const text = compare ? `ChatGPT ${left} · Claude ${right}` : left;
    list.append(element("li", `${fields[item.field]}: ${text}`));
  }
  block.append(list);
  if (!items.length) block.replaceChild(element("p", "Nenhum ponto neste grupo.", "muted"), list);
  return block;
}

async function start() {
  const [batch, analyses, consolidations, examples, settings] = await Promise.all([
    load("./data/candidates.example.json"),
    load("./data/analyses.example.json"),
    load("./data/consolidations.example.json"),
    load("./data/decisions.example.json"),
    load("./config/settings.example.json"),
  ]);
  const { candidates } = batch;
  const ids = new Map(candidates.map((item) => [item.id, item]));
  const results = new Map(consolidations.map((item) => [item.candidate_id, item]));
  const reports = new Map(candidates.map(({ id }) => [id, new Map()]));
  for (const report of analyses) reports.get(report.candidate_id).set(report.provider, report);
  const fields = { verification: "Verificação", recommendation: "Recomendação" };
  for (const [key, criterion] of Object.entries(settings.criteria)) fields[key] = criterion.label;

  const rubric = Object.values(settings.criteria).map(({ label, weight }) => `${label} ${weight}%`).join(" · ");
  byId("rubric").textContent = `${rubric}. Cada IA atribui notas de 0 a 5. A média ponderada das duas análises é convertida para 0–100. A pontuação orienta a fila e só aparece com as duas análises.`;

  let local = readLocal(ids);
  const filter = byId("filter");
  const candidateList = byId("candidate-list");
  const queue = byId("queue");
  const history = byId("history");

  function timeline() {
    return [...examples, ...local].sort((a, b) => Date.parse(a.at) - Date.parse(b.at));
  }

  function renderCandidates(statusById) {
    const expanded = new Set([...candidateList.querySelectorAll("details[open]")].map((node) => node.dataset.id));
    const cards = [];
    for (const candidate of candidates) {
      const reportsByProvider = reports.get(candidate.id);
      if (filter.value !== "all" && Number(filter.value) !== reportsByProvider.size) continue;

      const result = results.get(candidate.id);
      const card = element("details", undefined, "panel");
      card.dataset.id = candidate.id;
      card.open = expanded.has(candidate.id);
      const summary = element("summary");
      const title = element("span", undefined, "card-title");
      const heading = element("span", candidate.title);
      heading.className = "candidate-title";
      title.append(heading, element("span", result.score === null ? "Sem nota" : `${result.score}/100`, "score"));
      summary.append(title, element("div",
        `${candidate.category} · ${statuses[statusById.get(candidate.id)]} · ${reportsByProvider.size}/2 análises`, "meta"));
      card.append(summary, element("p", candidate.summary), element("p",
        `Data simulada: ${candidate.published_on.split("-").reverse().join("/")} · Fonte fictícia`, "meta"));

      const models = element("div", undefined, "models");
      for (const [key, label] of Object.entries(providers)) models.append(modelCard(label, reportsByProvider.get(key)));
      card.append(models);
      if (result.score !== null) {
        card.append(findings("Consensos", result.consensus, fields, false),
          findings("Divergências", result.divergences, fields, true));
      } else {
        card.append(element("p", "A comparação aguarda as duas análises.", "muted"));
      }
      cards.push(card);
    }
    candidateList.replaceChildren(...(cards.length ? cards : [element("p", "Nenhum candidato neste filtro.")]));
  }

  function reviewCard(candidate, state) {
    const card = element("article", undefined, "panel");
    const result = results.get(candidate.id);
    card.append(element("h3", candidate.title), element("p",
      `${statuses[state]} · ${result.score === null ? "Sem nota" : `Relevância ${result.score}/100`}`, "meta"));
    const form = element("form");
    const noteLabel = element("label", "Justificativa");
    const note = element("textarea");
    note.required = true;
    note.maxLength = 500;
    note.rows = 2;
    note.id = `note-${candidate.id}`;
    noteLabel.htmlFor = note.id;
    const actions = element("div", undefined, "actions");
    const decisionLabel = element("label", "Decisão");
    const decision = element("select");
    decision.id = `decision-${candidate.id}`;
    decisionLabel.htmlFor = decision.id;
    for (const [value, label] of Object.entries({
      under_review: "Solicitar complemento", approved: "Aprovar para pauta", rejected: "Rejeitar",
    })) {
      const option = element("option", label);
      option.value = value;
      decision.append(option);
    }
    if (result.score === null) decision.querySelector('[value="approved"]').disabled = true;
    const save = element("button", "Registrar decisão");
    const feedback = element("p", undefined, "muted");
    feedback.setAttribute("role", "status");
    actions.append(decisionLabel, decision, save);
    form.append(noteLabel, note, actions, feedback);
    form.addEventListener("submit", (event) => {
      event.preventDefault();
      if (!note.value.trim()) {
        feedback.textContent = "Escreva uma justificativa para a decisão.";
        note.focus();
        return;
      }
      const updated = [...local, {
        candidate_id: candidate.id, decision: decision.value, note: note.value.trim(),
        at: new Date().toISOString(),
      }];
      local = updated;
      let saved = true;
      try {
        localStorage.setItem(storageKey, JSON.stringify(local));
      } catch {
        saved = false;
      }
      render();
      const latest = byId("history-heading");
      latest.tabIndex = -1;
      latest.focus();
      notice.textContent = "";
      byId("decision-feedback").textContent = saved
        ? "Decisão registrada neste navegador."
        : "Decisão registrada nesta sessão. O navegador bloqueou o armazenamento.";
    });
    card.append(form);
    return card;
  }

  function currentStatuses(entries) {
    const statusById = new Map(candidates.map((item) => [item.id, item.status]));
    for (const entry of entries) statusById.set(entry.candidate_id, entry.decision);
    return statusById;
  }

  function render() {
    const entries = timeline();
    const statusById = currentStatuses(entries);
    const pending = candidates.filter(({ id }) => ["collected", "under_review"].includes(statusById.get(id)));
    pending.sort((a, b) => (results.get(b.id).score ?? -1) - (results.get(a.id).score ?? -1));

    const metrics = [
      ["Notícias candidatas", candidates.length],
      ["Com duas análises", consolidations.filter(({ score }) => score !== null).length],
      ["Com divergências", consolidations.filter(({ divergences }) => divergences.length > 0).length],
      ["Na fila editorial", pending.length],
    ];
    byId("metrics").replaceChildren(...metrics.map(([label, value]) => {
      const item = element("div", undefined, "metric");
      item.append(element("strong", value), element("span", label));
      return item;
    }));
    renderCandidates(statusById);
    queue.replaceChildren(...pending.map((item) => reviewCard(item, statusById.get(item.id))));
    if (!pending.length) queue.append(element("p", "A fila está vazia."));
    const feedback = element("p", undefined, "score");
    feedback.id = "decision-feedback";
    feedback.setAttribute("role", "status");
    history.replaceChildren(feedback, ...entries.reverse().map((entry) => {
      const card = element("article", undefined, "panel");
      const label = entry.decision === "under_review" ? "Complemento solicitado" : statuses[entry.decision];
      card.append(element("h3", ids.get(entry.candidate_id).title), element("p",
        `${label} · ${dateFormat.format(new Date(entry.at))}`, "meta"), element("p", entry.note));
      return card;
    }));
  }

  filter.addEventListener("change", () => renderCandidates(currentStatuses(timeline())));
  window.addEventListener("storage", (event) => {
    if (event.key === storageKey || event.key === null) {
      local = readLocal(ids);
      render();
    }
  });
  render();
  initTriage();
  initRealWorkflow();
  initWorkspace();
  byId("dashboard").hidden = false;
}

start().catch(() => {
  notice.textContent = "Falha ao carregar os dados demonstrativos. Abra o painel pelo servidor local descrito no README.";
});
