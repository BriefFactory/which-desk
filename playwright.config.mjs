/** @type {import('@playwright/test').PlaywrightTestConfig} */
const config = {
  testDir: "e2e",
  timeout: 60_000,
  use: {
    baseURL: "http://127.0.0.1:8080",
    headless: true,
  },
  webServer: {
    command: "node scripts/agentify/serve_site.mjs site --port 8080 --host 127.0.0.1",
    url: "http://127.0.0.1:8080",
    reuseExistingServer: !process.env.CI,
    timeout: 120_000,
  },
};

export default config;