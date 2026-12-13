import { App } from "./js/desk-page.mjs";

class SiteActions {
  static registerActions(actions) {
    actions.register(SiteActions.lookupProblemAction());
    actions.register(SiteActions.getSplitAction());
    actions.register(SiteActions.getRecentClosingsAction());
    actions.register(SiteActions.saveFollowupNoteAction());
    actions.register(SiteActions.getPageStateAction());
  }

  static lookupProblemAction() {
    return {
      name: "lookup_problem",
      description:
        "Match plain words to a NYC 311 complaint type and return agency counts, shares, descriptors and recent closing texts for the last 12 months. Call before explaining routing.",
      effect: "read",
      inputSchema: {
        type: "object",
        additionalProperties: false,
        required: ["text"],
        properties: {
          text: { type: "string", minLength: 1, maxLength: 500, description: "Problem description." },
          borough: { type: "string", maxLength: 40 },
          location_type: { type: "string", maxLength: 80 },
        },
      },
      execute: (args) => App.page.lookupProblem(args),
    };
  }

  static getSplitAction() {
    return {
      name: "get_split",
      description:
        "For one complaint type, return side by side descriptors and location types per agency. Use when the visitor asks how a split works.",
      effect: "read",
      inputSchema: {
        type: "object",
        additionalProperties: false,
        required: ["complaint_type"],
        properties: {
          complaint_type: { type: "string", minLength: 1, maxLength: 120 },
        },
      },
      execute: (args) => App.page.getSplit(args),
    };
  }

  static getRecentClosingsAction() {
    return {
      name: "get_recent_closings",
      description:
        "Return up to three recent resolution texts for a complaint type and agency from NYC 311 records.",
      effect: "read",
      inputSchema: {
        type: "object",
        additionalProperties: false,
        required: ["complaint_type", "agency"],
        properties: {
          complaint_type: { type: "string", minLength: 1, maxLength: 120 },
          agency: { type: "string", minLength: 1, maxLength: 20 },
        },
      },
      execute: (args) => App.page.getRecentClosings(args),
    };
  }

  static saveFollowupNoteAction() {
    return {
      name: "save_followup_note",
      description:
        "Save a short follow-up note in this browser with the matched agency and a source link. Returns updated notes.",
      effect: "write",
      inputSchema: {
        type: "object",
        additionalProperties: false,
        required: ["agency", "complaint_type", "note"],
        properties: {
          agency: { type: "string", minLength: 1, maxLength: 20 },
          complaint_type: { type: "string", minLength: 1, maxLength: 120 },
          note: { type: "string", minLength: 1, maxLength: 500 },
          source_url: { type: "string", maxLength: 400 },
        },
      },
      execute: (args) => App.page.saveFollowupNote(args),
    };
  }

  static getPageStateAction() {
    return {
      name: "get_page_state",
      description: "Read the current lookup result and saved notes on this page.",
      effect: "read",
      inputSchema: {
        type: "object",
        properties: {},
        additionalProperties: false,
      },
      execute: () => App.page.getPageState(),
    };
  }
}

export const registerActions = SiteActions.registerActions;