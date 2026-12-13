import assert from "node:assert/strict";
import { test, mock } from "node:test";
import {
  buildSodaUrl,
  clearSocrataSessionCache,
  fetchSocrataSlice,
  sodaResourceUrl,
} from "./socrata-slice.mjs";

test("buildSodaUrl encodes SoQL parts", () => {
  const url = buildSodaUrl(sodaResourceUrl("data.cityofnewyork.us", "erm2-nwe9"), {
    $select: "agency",
    $where: "complaint_type='Plumbing'",
  });
  assert.match(url, /erm2-nwe9\.json/);
  assert.match(url, /complaint_type/);
});

test("fetchSocrataSlice uses snapshot on live failure", async () => {
  clearSocrataSessionCache();
  const original = globalThis.fetch;
  globalThis.fetch = async () => {
    throw new Error("network down");
  };
  try {
    const result = await fetchSocrataSlice({
      domain: "data.cityofnewyork.us",
      datasetId: "erm2-nwe9",
      select: "agency",
      limit: 1,
      snapshot: {
        date: "2026-12-13",
        rows: [{ agency: "HPD" }],
      },
      requiredFields: ["agency"],
    });
    assert.equal(result.source, "snapshot");
    assert.equal(result.snapshotDate, "2026-12-13");
    assert.deepEqual(result.rows, [{ agency: "HPD" }]);
  } finally {
    globalThis.fetch = original;
  }
});

test("fetchSocrataSlice validates required fields", async () => {
  clearSocrataSessionCache();
  globalThis.fetch = mock.fn(async () => ({
    ok: true,
    async json() {
      return [{}];
    },
  }));
  try {
    await assert.rejects(
      () =>
        fetchSocrataSlice({
          domain: "data.cityofnewyork.us",
          datasetId: "erm2-nwe9",
          select: "agency",
          requiredFields: ["agency"],
        }),
      /Missing field agency/,
    );
  } finally {
    globalThis.fetch = mock.reset();
  }
});