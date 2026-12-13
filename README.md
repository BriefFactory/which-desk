# Which Desk

Which Desk is an unofficial NYC 311 routing reference built for the Cognizant Open Agentic Web Challenge. It matches plain-language problems to complaint types in the public [311 Service Requests](https://data.cityofnewyork.us/Social-Services/311-Service-Requests-from-2010-to-Present/erm2-nwe9) dataset and shows which agencies received requests like yours, how work split by descriptor and location type, and sample closing texts.

Built by Brief Factory. MIT license.

## Live sites

| Site | URL |
| --- | --- |
| Which Desk (main) | https://brieffactory.github.io/which-desk/ |
| HPD desk | https://which-desk-hpd.pages.dev/ |
| DOB desk | https://which-desk-dob.pages.dev/ |
| Tenant records desk (demo) | https://which-desk-records.pages.dev/ |

Each partner desk is a separate Cloudflare Pages project deployed from `partners/*`.

GitHub Pages on this repo uses **GitHub Actions** as its source (Settings, Pages, Build and deployment). After that, pushes to `main` run the deploy workflow and publish the `site/` folder at `/which-desk/` on the org site (for example `https://brieffactory.github.io/which-desk/`).

## Run locally

Requires Node.js 22+.

```bash
git clone https://github.com/BriefFactory/which-desk.git
cd which-desk
npm test
node scripts/agentify/serve_site.mjs site --port 8080 --host 127.0.0.1
```

For linked-site tests, run desks on separate hosts (see `docs/local-hosts.md`):

```bash
node scripts/agentify/serve_site.mjs partners/hpd-desk --port 8081 --host ::1
node scripts/agentify/serve_site.mjs partners/dob-desk --port 8082 --host ::1
node scripts/agentify/serve_site.mjs partners/records-desk --port 8083 --host ::1
```

Rebuild agent networks after HOCON edits:

```bash
npm run build:networks
```

## Data and snapshot

Live reads use the Socrata API (`data.cityofnewyork.us`, dataset `erm2-nwe9`) with an 8 second timeout. On failure, the UI uses `data/nyc311-snapshot.json`, labeled with the snapshot date.

Refresh the snapshot:

```bash
npm run build:snapshot
```

Counts on the site link to the Socrata query URL used. Verification figures since 2025-12-01 include Plumbing (HPD 4,911, DOB 4,062), re-fetched during the snapshot build.

## Assistant and privacy

The lookup table works without a model key. The embedded assistant uses the Open Agentic Web browser runtime (vendored under each site's `runtime/`). With BYOK, the visitor's messages and tool results go to the provider they choose in AI model settings (Otari, OpenRouter, or a pasted key for Google, Groq, OpenAI or Anthropic). Peer calls to agency desks send only complaint type, descriptor, borough and location type after a consent card. The visitor's API key does not go to partner sites.

## Community tool

`tools/socrata-slice/` is a zero-dependency module for cached Socrata reads with snapshot fallback. See its README.

## Tests

```bash
npm test
python3 scripts/slopcheck.py README.md docs site partners tools AGENTS.md
python3 scripts/slopcheck.py --code site/js site partners/*/js tools scripts/*.mjs
```

Agent network checks:

```bash
node scripts/agentify/build_network.mjs site/which_desk.hocon --manifest site/agent-manifest.json --check
node scripts/agentify/check_partner.mjs https://which-desk-hpd.pages.dev/hpd_desk --origin https://brieffactory.github.io
```

## Spec compliance

See `docs/spec-compliance.md`. Official Stage 1 validator: not released as of 2026-12-13 (re-check the [agentic-web](https://github.com/cognizant-ai-labs/agentic-web) repo).

## Limits

Unofficial, not run by New York City, cannot file 311 complaints. Data can lag Open Data by hours. Routing rules behind some splits are not in the public fields; the site says when the data shows a split without a visible rule.