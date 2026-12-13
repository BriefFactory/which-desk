import { App } from "../js/desk-page.mjs";
import { WHICH_DESK_ORIGINS } from "../js/config.mjs";

class BridgeActions {
  static CALLERS = WHICH_DESK_ORIGINS;

  static registerActions(actions) {
    actions.register({
      name: "agency_slice",
      description: "Read HPD slice of NYC 311 for a complaint type and filters.",
      effect: "read",
      availability: "bridge",
      callerOrigins: BridgeActions.CALLERS,
      inputSchema: {
        type: "object",
        additionalProperties: false,
        required: ["complaint_type"],
        properties: {
          complaint_type: { type: "string", minLength: 1, maxLength: 120 },
          descriptor: { type: "string", maxLength: 120 },
          borough: { type: "string", maxLength: 40 },
          location_type: { type: "string", maxLength: 80 },
        },
      },
      execute: (args) => App.page.answerSlice(args),
    });
  }
}

export const registerActions = BridgeActions.registerActions;
