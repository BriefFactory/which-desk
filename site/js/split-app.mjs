import { buildSplitView } from "./lookup-engine.mjs";

function el(id) {
  return document.getElementById(id);
}

async function boot() {
  const params = new URLSearchParams(location.search);
  const type = params.get("type") || "Plumbing";
  el("split-type").textContent = type;
  const result = await buildSplitView(type);
  const target = el("split-body");
  if (!result.ok) {
    target.innerHTML = `<p>${result.reason}</p>`;
    return;
  }
  if (result.ambiguous_note) {
    target.innerHTML = `<p class="meta-line">${result.ambiguous_note}</p>`;
  }
  const cols = Object.entries(result.agencies)
    .map(([agency, block]) => {
      const descRows = block.descriptors
        .map((d) => `<tr><td>${d.descriptor}</td><td>${d.count}</td></tr>`)
        .join("");
      const locRows = block.location_types
        .map((d) => `<tr><td>${d.location_type}</td><td>${d.count}</td></tr>`)
        .join("");
      return `<div><h3 class="agency-label">${agency}</h3>
        <table class="data"><caption>Descriptors</caption><thead><tr><th>Descriptor</th><th>Count</th></tr></thead><tbody>${descRows}</tbody></table>
        <table class="data"><caption>Location types</caption><thead><tr><th>Type</th><th>Count</th></tr></thead><tbody>${locRows}</tbody></table></div>`;
    })
    .join("");
  target.innerHTML = `<div class="split-columns">${cols}</div>`;
}

boot();