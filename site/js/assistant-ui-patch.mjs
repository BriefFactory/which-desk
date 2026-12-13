/** Replace vendored runtime copy that contains an em dash in the pending LLM badge. */
export function patchPendingLlmBadge(root = document) {
  const fix = (el) => {
    if (!el?.classList?.contains("pending")) return;
    const t = el.textContent || "";
    if (t.includes("awaiting verification")) {
      el.textContent = "LLM configured, awaiting verification";
    }
  };
  root.querySelectorAll(".ns-llmbadge.pending").forEach(fix);
  const observer = new MutationObserver(() => {
    root.querySelectorAll(".ns-llmbadge.pending").forEach(fix);
  });
  observer.observe(root.body || root.documentElement, { subtree: true, childList: true, characterData: true });
}