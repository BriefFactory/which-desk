import { App } from "./js/desk-page.mjs";
import { patchPendingLlmBadge } from "./js/assistant-ui-patch.mjs";
import { sanitizePeerPayload, stripPersonalFromText } from "./js/strip-personal.mjs";

if (typeof globalThis !== "undefined") {
  globalThis.__whichDeskSanitizePeerPayload = sanitizePeerPayload;
}

export class AssistantMount {
  static GREETING =
    "I can match your words to NYC 311 complaint types, show which agencies received similar requests, read closing texts, and ask the HPD or DOB desk after you approve each contact. I cannot file 311 complaints.";

  static DIALOGS = {};

  static async start() {
    const status = document.querySelector("#assistant-status");
    const siteBase = new URL("./", import.meta.url).href;
    try {
      const { boot } = await import("./runtime/index.js");
      const booted = await boot("#agent-app", {
        originUrl: siteBase,
        sandboxWorkerUrl: new URL("runtime/sandbox-worker.js", siteBase).href,
      });
      AssistantMount.engine = booted.engine;
      AssistantMount.defaultConsent = booted.engine.onConsent;
      booted.engine.onConsent = AssistantMount.consentWithLog;
      const needsKey = AssistantMount.needsKey(booted.engine);
      status.textContent = needsKey
        ? "Assistant needs your AI provider key. Add it in AI model settings below."
        : "Assistant connected to this page.";
      if (!needsKey) {
        AssistantMount.greet();
      }
      patchPendingLlmBadge(document);
      return booted.engine;
    } catch (error) {
      status.textContent = "The assistant could not load. Lookup still works without a key.";
      console.error("Assistant startup failed", error);
      return null;
    }
  }

  static needsKey(engine) {
    return !engine.mockLLM && !engine.publisherFundedLLM && (!engine.byokKey || engine.byokKey === "demo");
  }

  static greet() {
    const first = document.querySelector("#ns-msgs .ns-msg.bot");
    if (first) {
      first.textContent = AssistantMount.GREETING;
    }
  }

  static async consentWithLog(info) {
    if (info?.requestText) {
      info.requestText = stripPersonalFromText(String(info.requestText));
    }
    const decision = await AssistantMount.defaultConsent(info);
    const preview = stripPersonalFromText(String(info?.preview ?? info?.requestText ?? ""));
    App.page.logPeerCall({
      direction: "outbound",
      partner_label: info?.peerLabel ?? info?.label ?? info?.host ?? "partner",
      partner_origin: info?.peerOrigin ?? info?.host ?? "",
      request_preview: preview,
      consent: decision ?? "decline",
      key_sent: false,
    });
    return decision;
  }
}

if (typeof window !== "undefined") {
  await AssistantMount.start();
}