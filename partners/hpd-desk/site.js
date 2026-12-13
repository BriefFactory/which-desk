export class AssistantMount {
  static GREETING = "I answer about HPD desk requests in NYC 311 public data for this agency only.";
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
function codeTitle(t) { return t; }
if (typeof window !== "undefined") await AssistantMount.start();
