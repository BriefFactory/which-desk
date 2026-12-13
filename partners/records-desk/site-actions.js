class SiteActions {
  static registerActions(actions) {
    actions.register({
      name: "get_page_state",
      description: "Read the demo page state.",
      effect: "read",
      inputSchema: { type: "object", properties: {}, additionalProperties: false },
      execute: () => ({ ok: true, demo: "tenant-records-desk" }),
    });
  }
}

export const registerActions = SiteActions.registerActions;