import assert from "node:assert/strict";
import { test } from "node:test";
import { matchComplaint, agencyShares } from "../js/lookup-engine.mjs";
import { stripPersonalFromText } from "../js/strip-personal.mjs";

test("matchComplaint finds plumbing from leak words", () => {
  const keywords = [
    { terms: ["leak"], complaint_type: "Plumbing", weight: 10 },
    { terms: ["vehicle"], complaint_type: "Abandoned Vehicle", weight: 10 },
  ];
  assert.equal(matchComplaint("water leak on floor", keywords), "Plumbing");
});

test("agencyShares sums to one", () => {
  const shares = agencyShares([{ agency: "HPD", cnt: "3" }, { agency: "DOB", cnt: "1" }]);
  const total = shares.reduce((s, r) => s + r.share, 0);
  assert.ok(Math.abs(total - 1) < 0.001);
});

test("stripPersonalFromText removes street numbers", () => {
  const out = stripPersonalFromText("leak at 123 Main Street Brooklyn");
  assert.ok(!out.includes("123 Main"));
});