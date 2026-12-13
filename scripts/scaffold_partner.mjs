#!/usr/bin/env node
/** Generate HPD or DOB desk site files. */
import { writeFile, mkdir } from "node:fs/promises";
import path from "node:path";

const [agency, code, slug, networkName] = process.argv.slice(2);
if (!agency || !code) {
  console.error("Usage: node scaffold_partner.mjs <Name> <CODE> <slug> <network>");
  process.exit(1);
}
const net = networkName || `${slug}_desk`;
const root = path.join("partners", slug);

await mkdir(path.join(root, "js"), { recursive: true });

await writeFile(
  path.join(root, "js", "desk-page.mjs"),
  `import { createAgencyPage } from "./agency-page.mjs";

const siteBase = new URL("../", import.meta.url).href;
export const App = { page: createAgencyPage("${code}", siteBase) };
`,
);

const siteActions = `import { App } from "./js/desk-page.mjs";

class SiteActions {
  static registerActions(actions) {
    actions.register({
      name: "agency_slice",
      description: "Counts, descriptors, median days to close, and sample closings for ${code} requests.",
      effect: "read",
      inputSchema: {
        type: "object",
        additionalProperties: false,
        required: ["complaint_type"],
        properties: {
          complaint_type: { type: "string", minLength: 1, maxLength: 120 },
          descriptor: { type: "string", maxLength: 120 },
          borough: { type: "string", maxLength: 40 },
          location_type: { type: "string", maxLength: 80 },
        },
      },
      execute: (args) => App.page.answerSlice(args),
    });
  }
}

export const registerActions = SiteActions.registerActions;
`;

await writeFile(path.join(root, "site-actions.js"), siteActions);

const bridge = `import { App } from "../js/desk-page.mjs";
import { WHICH_DESK_ORIGINS } from "../js/config.mjs";

class BridgeActions {
  static CALLERS = WHICH_DESK_ORIGINS;

  static registerActions(actions) {
    actions.register({
      name: "agency_slice",
      description: "Read ${code} slice of NYC 311 for a complaint type and filters.",
      effect: "read",
      availability: "bridge",
      callerOrigins: BridgeActions.CALLERS,
      inputSchema: {
        type: "object",
        additionalProperties: false,
        required: ["complaint_type"],
        properties: {
          complaint_type: { type: "string", minLength: 1, maxLength: 120 },
          descriptor: { type: "string", maxLength: 120 },
          borough: { type: "string", maxLength: 40 },
          location_type: { type: "string", maxLength: 80 },
        },
      },
      execute: (args) => App.page.answerSlice(args),
    });
  }
}

export const registerActions = BridgeActions.registerActions;
`;

await writeFile(path.join(root, "bridge", "bridge-actions.js"), bridge);

console.log("Scaffolded", root);