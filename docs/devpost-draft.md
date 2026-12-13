# Which Desk

Tagline: Which NYC agency took 311 requests like yours, answered from the city's own 311 records, with each agency's desk on its own site.

Which Desk is an unofficial routing desk for NYC 311 complaints that more than one city agency handles. A resident describes a problem in plain words. The page matches it to complaint types in the public NYC 311 Service Requests dataset and shows which agencies received requests like it, how the split falls by descriptor and location, and how similar requests were closed. With their own model key, the visitor can ask the assistant to check with an agency desk on another site. A consent card names that desk and the request before anything is sent.

## Technological Implementation

- Built to Open Agentic Web MVP Profile 0.3 with the reference browser runtime, copied unchanged.
- 2 agents in the main network: a front agent that runs lookups through registered site actions and a records reader that reads closing texts.
- Four agentic sites on 4 origins. Which Desk calls the HPD and DOB desks after consent; the Records desk calls Which Desk through its action bridge, which shares `route_lookup` and `get_split` read actions.
- Live reads from NYC Open Data with a dated snapshot fallback. 8 automated tests in `npm test`. Checks page shows the runtime refusing an invalid network, a cycle, an over-budget request and a denied origin.

## Design

- The lookup works with no key, so the answer is on screen before any model runs.
- The assistant, model settings and peer answers sit inside the page layout.
- Each result links to the query it came from and shows the data date.

## Potential Impact

- Since Dec 1, 2025, 12 of 208 NYC 311 complaint types in the window went to more than one agency. Plumbing went to HPD 4,911 times and DOB 4,062 times.
- For tenants, organizers and council district offices, knowing which agency took similar requests helps them read a closing notice and decide where to follow up.
- Community tool: socrata-slice, a small module for cached, CORS-safe reads from Socrata open data portals with a snapshot fallback: https://github.com/BriefFactory/which-desk/tree/main/tools/socrata-slice

## Quality of the Idea

- Each agency desk answers only for its own agency's records, the way separate offices keep separate files. The visitor's agent asks each desk in turn, and the visitor approves each contact.
- The site says when the data shows a split but not the rule behind it.

Built by Brief Factory. Live: https://brieffactory.github.io/which-desk/. Code (MIT): https://github.com/BriefFactory/which-desk. Video: [YouTube URL].