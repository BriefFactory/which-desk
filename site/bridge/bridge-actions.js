import { runLookup, buildSplitView } from "../js/lookup-engine.mjs";
import { MAIN_BASE_PROD, PARTNER_ORIGINS } from "../js/config.mjs";

class BridgeActions {
  static CALLERS = [
    PARTNER_ORIGINS.records,
    "https://brieffactory.github.io",
    "http://127.0.0.1:8080",
    "http://[::1]:8083",
  ];

  static registerActions(actions) {
    actions.register(BridgeActions.routeLookupAction());
    actions.register(BridgeActions.getSplitAction());
  }

  static routeLookupAction() {
    return {
      name: "route_lookup",
      description:
        "Match words to a NYC 311 complaint type and return agency counts and shares (read only). For partner sites after consent.",
      effect: "read",
      availability: "bridge",
      callerOrigins: BridgeActions.CALLERS,
      inputSchema: {
        type: "object",
        additionalProperties: false,
        required: ["text"],
        properties: {
          text: { type: "string", minLength: 1, maxLength: 400 },
          borough: { type: "string", maxLength: 40 },
          location_type: { type: "string", maxLength: 80 },
        },
      },
      execute: (args) => runLookup(args),
    };
  }

  static getSplitAction() {
    return {
      name: "get_split",
      description: "Return per-agency descriptors and location types for a split complaint type.",
      effect: "read",
      availability: "bridge",
      callerOrigins: BridgeActions.CALLERS,
      inputSchema: {
        type: "object",
        additionalProperties: false,
        required: ["complaint_type"],
        properties: {
          complaint_type: { type: "string", minLength: 1, maxLength: 120 },
        },
      },
      execute: (args) => buildSplitView(args.complaint_type),
    };
  }
}

export const registerActions = BridgeActions.registerActions;