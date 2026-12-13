import assert from "node:assert/strict";
import { test } from "node:test";
import { registerActions } from "../site-actions.js";

test("site actions register expected names", () => {
  const names = [];
  registerActions({
    register(def) {
      names.push(def.name);
    },
  });
  assert.deepEqual(names.sort(), [
    "get_page_state",
    "get_recent_closings",
    "get_split",
    "lookup_problem",
    "save_followup_note",
  ]);
});