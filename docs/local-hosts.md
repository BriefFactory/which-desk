# Local multi-origin setup

The agentify-website skill expects partner sites on distinct host names so consent and CORS behave like production.

```bash
node scripts/agentify/serve_site.mjs site --port 8080 --host 127.0.0.1
node scripts/agentify/serve_site.mjs partners/hpd-desk --port 8081 --host ::1
node scripts/agentify/serve_site.mjs partners/dob-desk --port 8082 --host ::1
node scripts/agentify/serve_site.mjs partners/records-desk --port 8083 --host ::1
```

For local peer calls, temporarily point `site/which_desk.hocon` partner URLs at the `::1` origins and rebuild the network, or test outbound calls against the Cloudflare Pages URLs once deployed.