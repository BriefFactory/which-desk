import { App } from "./desk-page.mjs";
import { snapshotMeta, verificationCounts } from "./nyc311.mjs";

function el(id) {
  return document.getElementById(id);
}

function fmtShare(n) {
  return `${(n * 100).toFixed(1)}%`;
}

function renderLookup(result) {
  const target = el("lookup-results");
  if (!result.ok) {
    target.innerHTML = `<p>${result.reason}</p>`;
    if (result.split_types) {
      const list = result.split_types.slice(0, 30).join(", ");
      target.innerHTML += `<p class="meta-line">Complaint types that split across agencies include: ${list}, and others.</p>`;
    }
    return;
  }
  const rows = result.agencies
    .map(
      (a) =>
        `<tr><td><span class="agency-label">${a.agency}</span> ${a.agency_name ?? ""}</td><td>${a.count}</td><td>${fmtShare(a.share)}</td></tr>`,
    )
    .join("");
  const descBlocks = result.agencies
    .map((a) => {
      const desc = a.descriptors.map((d) => `${d.descriptor} (${d.count})`).join("; ") || "(none)";
      const closings = a.recent_closings
        .map(
          (c) =>
            `<li><span class="meta-line">${c.closed_date?.slice(0, 10) ?? ""}</span> ${c.resolution_description}</li>`,
        )
        .join("");
      return `<h3>${a.agency}</h3><p class="meta-line">Descriptors: ${desc}</p><ul>${closings}</ul>`;
    })
    .join("");
  target.innerHTML = `
    <p><strong>${result.complaint_type}</strong>${result.descriptor ? ` · matched descriptor: ${result.descriptor}` : ""}</p>
    <p class="meta-line">${result.data_label}. Window from ${result.window_start}. <a href="${result.query_url}">Query link</a></p>
    <table class="data" aria-label="Agency counts"><thead><tr><th>Agency</th><th>Count</th><th>Share</th></tr></thead><tbody>${rows}</tbody></table>
    ${descBlocks}
    <p><a href="split.html?type=${encodeURIComponent(result.complaint_type)}">Open split view</a></p>`;
}

async function runLookupForm(ev) {
  ev.preventDefault();
  const text = el("problem-text").value;
  const borough = el("borough").value;
  const location_type = el("location-type").value;
  el("lookup-status").textContent = "Loading.";
  const result = await App.page.lookupProblem({ text, borough, location_type });
  el("lookup-status").textContent = "";
  renderLookup(result);
}

async function loadFooterMeta() {
  const meta = await snapshotMeta();
  const verify = await verificationCounts();
  const plumbing = verify?.Plumbing?.rows
    ?.map((r) => `${r.agency} ${r.cnt}`)
    .join(", ");
  el("data-snapshot-date").textContent = meta.builtAt;
  el("verify-plumbing").textContent = plumbing ?? "";
}

function setupNotes() {
  const btn = el("download-notes");
  if (!btn) return;
  btn.addEventListener("click", () => {
    const notes = App.page.getState().saved_notes;
    const md = notes
      .map(
        (n) =>
          `## ${n.complaint_type} → ${n.agency}\n\n${n.note}\n\nSaved ${n.saved_at}\n\nSource: ${n.source_url ?? "n/a"}\n`,
      )
      .join("\n");
    const blob = new Blob([md], { type: "text/markdown" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = "which-desk-notes.md";
    a.click();
  });
}

export async function bootIndex() {
  el("lookup-form")?.addEventListener("submit", runLookupForm);
  setupNotes();
  await loadFooterMeta();
}

if (document.getElementById("lookup-form")) {
  bootIndex();
}