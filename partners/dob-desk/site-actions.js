import { App } from "./js/desk-page.mjs";

class SiteActions {
  static registerActions(actions) {
    actions.register({
      name: "agency_slice",
      description: "Counts, descriptors, median days to close, and sample closings for DOB requests.",
      effect: "read",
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

export const registerActions = SiteActions.registerActions;
