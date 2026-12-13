export class AssistantMount {
  static GREETING =
    "I am a demo tenant records desk. I can ask Which Desk which agency took 311 requests like yours, after you approve the contact.";
  static DIALOGS = {};
  static async start() {
    const status = document.querySelector("#assistant-status");
    const siteBase = new URL("./", import.meta.url).href;
    try {
      const { boot } = await import("./runtime/index.js");
      await boot("#agent-app", {
        originUrl: siteBase,
        sandboxWorkerUrl: new URL("runtime/sandbox-worker.js", siteBase).href,
      });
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