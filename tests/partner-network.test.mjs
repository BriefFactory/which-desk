import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { test } from "node:test";

const CHECKS = [
  ["site", "site/which_desk.hocon", "site/agent-manifest.json"],
  ["hpd", "partners/hpd-desk/hpd_desk.hocon", "partners/hpd-desk/agent-manifest.json"],
  ["dob", "partners/dob-desk/dob_desk.hocon", "partners/dob-desk/agent-manifest.json"],
  ["records", "partners/records-desk/records_desk.hocon", "partners/records-desk/agent-manifest.json"],
];

function runBuildNetwork(hocon, manifest) {
  return new Promise((resolve, reject) => {
    const child = spawn(
      process.execPath,
      ["scripts/agentify/build_network.mjs", hocon, "--manifest", manifest, "--check"],
      { cwd: new URL("../", import.meta.url).pathname, stdio: ["ignore", "pipe", "pipe"] },
    );
    let stderr = "";
    child.stderr.on("data", (c) => {
      stderr += c;
    });
    child.on("close", (code) => {
      if (code === 0) resolve();
      else reject(new Error(stderr || `exit ${code}`));
    });
  });
}

for (const [label, hocon, manifest] of CHECKS) {
  test(`build_network --check passes for ${label}`, async () => {
    await runBuildNetwork(hocon, manifest);
    assert.ok(true);
  });
}