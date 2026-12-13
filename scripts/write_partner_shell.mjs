#!/usr/bin/env node
import { writeFile } from "node:fs/promises";
import path from "node:path";

const [slug, title, network, front, origin] = process.argv.slice(2);
const root = path.join("partners", slug);

const manifest = {
  brand: `${title} Assistant`,
  networks: [
    {
      name: network,
      front_man: front,
      hocon: `./${network}.network.json`,
      description: `Unofficial ${title} desk from NYC 311 public data.`,
      tags: ["agentified-website", "nyc-311"],
      sample_queries: [],
    },
  ],
  llm_router: {
    base_url: "https://api.otari.ai/api/v1",
    mock: false,
    byok_router: "https://api.otari.ai/api/v1",
  },
  allowed_peers: [],
  peer_policy: { mode: "closed", deny_origins: [], note: "No outbound peers." },
  agent_mcp: {
    protocol: "nsdeploy-agent-mcp/v1",
    network,
    front_man: front,
    available: false,
    reason: "Static bundle.",
  },
  theme: { primary: "#1e3a5f" },
  linking: {
    protocol: "nsdeploy-link/v1",
    exports: [{ network, front_man: front, aliases: [network, front], url: network }],
    imports: [],
    link_updates: { mode: "browser-local" },
  },
  deployment: {
    mode: "static",
    self_contained_runtime: true,
    browser_mock: false,
    direct_byok: true,
    direct_mcp_requires_cors: true,
    public_mcp_facade: false,
  },
  actions: {
    version: 1,
    module: "./site-actions.js",
    bridge: "./bridge/action-bridge.html",
    agentTools: ["agency_slice"],
  },
};

await writeFile(path.join(root, "agent-manifest.json"), JSON.stringify(manifest, null, 2));
await writeFile(path.join(root, "links.json"), JSON.stringify({ version: 1, links: [] }, null, 2));

const html = `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <meta http-equiv="Content-Security-Policy" content="default-src 'self'; connect-src 'self' https://data.cityofnewyork.us https://api.otari.ai; script-src 'self'; style-src 'self' 'unsafe-inline'; base-uri 'self'">
  <title>${title}</title>
  <link rel="stylesheet" href="styles.css">
  <script type="module" src="site.js"></script>
</head>
<body>
  <header class="site-header">
    <h1>${title}</h1>
    <p class="tagline">Built by Brief Factory from public NYC 311 data. Not an NYC agency site.</p>
  </header>
  <main>
    <section id="assistant" class="assistant">
      <h2>Ask this desk</h2>
      <p class="assistant-note">Your messages go to the LLM provider you choose below.</p>
      <p id="assistant-status" role="status">Connecting…</p>
      <div id="agent-app">
        <div data-ns-slot="header"></div>
        <div data-ns-slot="chat"></div>
        <div data-ns-slot="settings"></div>
      </div>
    </section>
  </main>
</body>
</html>`;

await writeFile(path.join(root, "index.html"), html);
await writeFile(path.join(root, "_headers"), "/*\n  Access-Control-Allow-Origin: *\n");

const siteJs = `export class AssistantMount {
  static GREETING = "I answer about ${title} requests in NYC 311 public data for this agency only.";
  static DIALOGS = {};
  static async start() {
    const status = document.querySelector("#assistant-status");
    const siteBase = new URL("./", import.meta.url).href;
    try {
      const { boot } = await import("./runtime/index.js");
      await boot("#agent-app", { originUrl: siteBase, sandboxWorkerUrl: new URL("runtime/sandbox-worker.js", siteBase).href });
      status.textContent = "Assistant connected.";
      const first = document.querySelector("#ns-msgs .ns-msg.bot");
      if (first) first.textContent = AssistantMount.GREETING;
    } catch (e) {
      status.textContent = "Assistant could not load.";
      console.error(e);
    }
  }
}
if (typeof window !== "undefined") await AssistantMount.start();
`;

await writeFile(path.join(root, "site.js"), siteJs);
await writeFile(path.join(root, "styles.css"), `@import url("../../site/styles.css");\n`);

console.log("Wrote shell for", slug, "origin", origin);