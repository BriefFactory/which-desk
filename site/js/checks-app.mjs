import { App } from "./desk-page.mjs";
import { AgentNetwork, validateNetwork } from "../runtime/kernel.js";
import { consumeAgentBudget } from "../runtime/runner.js";
import { RemoteRegistry } from "../runtime/remote.js";

function show(id, text) {
  const el = document.getElementById(id);
  if (el) el.textContent = text;
}

function renderPeerLog() {
  const log = App.page.getState().peer_log;
  const body = document.getElementById("peer-log");
  if (!body) return;
  if (!log.length) {
    body.innerHTML = `<tr><td colspan="6">No peer calls logged yet. Use the assistant on the home page.</td></tr>`;
    return;
  }
  body.innerHTML = log
    .map(
      (row) =>
        `<tr><td>${row.at}</td><td>${row.direction}</td><td>${row.partner_origin}</td><td>${row.request_preview ?? ""}</td><td>${row.consent}</td><td>no</td></tr>`,
    )
    .join("");
}

async function bootEngine() {
  const siteBase = new URL("../", import.meta.url).href;
  const { boot } = await import("../runtime/index.js");
  const booted = await boot("#agent-app-hidden", {
    originUrl: siteBase,
    sandboxWorkerUrl: new URL("../runtime/sandbox-worker.js", import.meta.url).href,
  });
  return booted.engine;
}

function runInvalidNetwork() {
  const broken = new AgentNetwork({ metadata: {}, tools: [] });
  const validation = validateNetwork(broken);
  if (validation.ok) {
    show("err-invalid", "Expected validation errors but network was accepted.");
    return;
  }
  show("err-invalid", validation.errors.join("\n"));
}

function runDeniedOrigin(engine) {
  try {
    engine._assertAllowedPeer("https://not-allowed.example.com/bad_net", engine.manifest);
    show("err-denied", "Expected denial but peer was allowed.");
  } catch (err) {
    show("err-denied", err.message || String(err));
  }
}

function runCycle() {
  try {
    const reg = new RemoteRegistry();
    const key = "https://example.com::which_desk";
    reg.checkCycle([key], "https://example.com", "which_desk");
    show("err-cycle", "Expected cycle error.");
  } catch (err) {
    show("err-cycle", err.message || String(err));
  }
}

function runOverBudget() {
  const composition = {
    agentCalls: 24,
    maxAgentCalls: 24,
    deadline: Date.now() + 60_000,
    peerCalls: new Map(),
  };
  const reason = consumeAgentBudget(composition);
  show("err-budget", reason || "No budget error returned.");
}

async function wireButtons(engine) {
  document.getElementById("btn-invalid")?.addEventListener("click", runInvalidNetwork);
  document.getElementById("btn-denied")?.addEventListener("click", () => runDeniedOrigin(engine));
  document.getElementById("btn-cycle")?.addEventListener("click", runCycle);
  document.getElementById("btn-budget")?.addEventListener("click", runOverBudget);
  document.getElementById("btn-refresh-log")?.addEventListener("click", renderPeerLog);
}

export async function bootChecks() {
  let engine = null;
  try {
    engine = await bootEngine();
    show("checks-boot", "Runtime loaded for policy checks.");
  } catch (err) {
    show("checks-boot", `Runtime boot failed: ${err.message}`);
  }
  await wireButtons(engine);
  renderPeerLog();
}

if (document.getElementById("btn-invalid")) {
  bootChecks();
}