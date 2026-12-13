import assert from "node:assert/strict";
import { test } from "node:test";
import { registerActions } from "../site-actions.js";

test("records desk registers get_page_state", () => {
  const names = [];
  registerActions({
    register(def) {
      names.push(def.name);
    },
  });
  assert.deepEqual(names, ["get_page_state"]);
});