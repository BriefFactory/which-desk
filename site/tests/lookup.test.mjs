import assert from "node:assert/strict";
import { test } from "node:test";
import { matchComplaint, agencyShares, matchDescriptorForText } from "../js/lookup-engine.mjs";
import { sanitizePeerPayload, stripPersonalFromText } from "../js/strip-personal.mjs";
import { snapshotFilterKey } from "../js/snapshot-filters.mjs";
import { buildLookupWhere } from "../js/query-where.mjs";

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

test("sanitizePeerPayload strips address from request field", () => {
  const out = sanitizePeerPayload({
    request: "complaint_type=Plumbing; leak at 88 Oak Ave; borough=BROOKLYN",
  });
  assert.equal(typeof out.request, "string");
  assert.ok(!out.request.includes("88 Oak"));
});

test("matchDescriptorForText picks term that appears in visitor text", () => {
  const keywords = [
    { terms: ["drainage"], complaint_type: "Plumbing", descriptor: "Plumbing - Drainage", weight: 100 },
    { terms: ["leak"], complaint_type: "Plumbing", descriptor: "Plumbing - Leak", weight: 50 },
  ];
  assert.equal(
    matchDescriptorForText("water leak on bathroom floor", "Plumbing", keywords),
    "Plumbing - Leak",
  );
});

test("buildLookupWhere includes borough and location filters", () => {
  const where = buildLookupWhere({
    complaintType: "Plumbing",
    windowStartIso: "2024-12-13T00:00:00.0",
    borough: "BROOKLYN",
    location_type: "Residential",
  });
  assert.match(where, /borough='BROOKLYN'/);
  assert.match(where, /location_type='Residential'/);
});

test("snapshotFilterKey encodes filters", () => {
  assert.equal(snapshotFilterKey(null, null), "all");
  assert.equal(snapshotFilterKey("BROOKLYN", "Residential"), "borough:BROOKLYN|location:Residential");
});