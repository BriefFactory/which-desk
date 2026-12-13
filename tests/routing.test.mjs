import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { test } from "node:test";

test("snapshot verification plumbing counts match brief", async () => {
  const snap = JSON.parse(await readFile(new URL("../data/nyc311-snapshot.json", import.meta.url)));
  const rows = snap.verificationSinceSplit.Plumbing.rows;
  const map = Object.fromEntries(rows.map((r) => [r.agency, Number(r.cnt)]));
  assert.equal(map.HPD, 4911);
  assert.equal(map.DOB, 4062);
});