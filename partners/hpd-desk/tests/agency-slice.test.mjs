import assert from "node:assert/strict";
import { test } from "node:test";
import { registerActions } from "../site-actions.js";

test("hpd desk registers agency_slice", () => {
  const names = [];
  registerActions({
    register(def) {
      names.push(def.name);
    },
  });
  assert.deepEqual(names, ["agency_slice"]);
});