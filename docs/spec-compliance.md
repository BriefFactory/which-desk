# Spec compliance (MVP Profile 0.3)

| Spec section | How Which Desk meets it |
| --- | --- |
| 1 Agent network | `site/which_desk.hocon` published as `which_desk.network.json` with agents `which_desk` and `records_reader`. |
| 1 Manifest | `site/agent-manifest.json`, discovery files, `links.json`, action module, bridge. |
| 4 BYOK | Runtime model settings on main and partner pages. |
| 4 Site actions | `lookup_problem`, `get_split`, `get_recent_closings`, `save_followup_note`, `get_page_state`. |
| 5 Linking | Outbound: HPD and DOB desk URLs in `tools` with `link_labels` and `allowed_peers`. Inbound: `route_lookup` and `get_split` in `bridge/bridge-actions.js`. |
| 6 Publish HTTPS | GitHub Pages (main) and Cloudflare Pages (partners). |
| 6 Internal agent + grounded action | `records_reader` and `website_lookup_problem`. |
| 6 Second origin | Agency desks and records desk on separate origins. |
| 6 Key isolation | Documented in README; checks page peer log marks `key_sent: no`. |
| 6 Failure cases | `site/checks.html` buttons for invalid network, cycle, budget, denied origin. |