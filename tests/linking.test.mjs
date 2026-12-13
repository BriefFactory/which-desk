import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { test } from "node:test";

const ROOT = new URL("../", import.meta.url);

async function readJson(path) {
  return JSON.parse(await readFile(new URL(path, ROOT)));
}

test("main manifest peers match allowed_peers", async () => {
  const manifest = await readJson("site/agent-manifest.json");
  const peers = (manifest.allowed_peers || []).map((u) => new URL(u).origin);
  const net = await readJson("site/which_desk.network.json");
  const tools = net.tools?.find((t) => t.name === "which_desk")?.tools ?? [];
  const remote = tools.filter((t) => String(t).startsWith("https://"));
  for (const url of remote) {
    const origin = new URL(url).origin;
    assert.ok(peers.includes(origin), `missing allowed peer for ${origin}`);
  }
});

test("published linking files match manifest exports", async () => {
  const manifest = await readJson("site/agent-manifest.json");
  const published = await readJson("site/.well-known/nsdeploy.json");
  assert.equal(published.protocol, manifest.linking.protocol);
  const exportNames = new Set((manifest.linking.exports || []).map((e) => e.network));
  for (const row of published.exports || []) {
    assert.ok(exportNames.has(row.network), `unexpected export ${row.network}`);
  }
});

test("HPD and DOB manifests export their desk networks", async () => {
  for (const slug of ["hpd-desk", "dob-desk"]) {
    const manifest = await readJson(`partners/${slug}/agent-manifest.json`);
    const name = slug.startsWith("hpd") ? "hpd_desk" : "dob_desk";
    const exp = (manifest.linking.exports || []).find((e) => e.network === name);
    assert.ok(exp, `${slug} should export ${name}`);
    const desc = manifest.networks?.[0]?.description || "";
    assert.ok(!desc.includes("desk desk"), desc);
  }
});