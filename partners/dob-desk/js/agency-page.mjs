import { NYC_DOMAIN, NYC_311_DATASET } from "./config.mjs";
import { fetchSocrataSlice, buildSodaUrl, sodaResourceUrl } from "./socrata-slice.mjs";

let snapshotPromise;

async function loadSnapshot(siteBase) {
  if (!snapshotPromise) {
    snapshotPromise = fetch(new URL("data/nyc311-snapshot.json", siteBase).href).then((r) => {
      if (!r.ok) throw new Error("Snapshot missing");
      return r.json();
    });
  }
  return snapshotPromise;
}

/**
 * @param {string} agencyCode
 * @param {string} siteBaseUrl
 */
export function createAgencyPage(agencyCode, siteBaseUrl) {
  return {
    agency: agencyCode,

    async answerSlice({ complaint_type, descriptor, borough, location_type }) {
      if (!complaint_type) {
        return { ok: false, reason: "complaint_type is required." };
      }
      const snap = await loadSnapshot(siteBaseUrl);
      const parts = [`agency='${agencyCode.replace(/'/g, "''")}'`, `complaint_type='${complaint_type.replace(/'/g, "''")}'`];
      if (descriptor) parts.push(`descriptor='${descriptor.replace(/'/g, "''")}'`);
      if (borough) parts.push(`borough='${borough.replace(/'/g, "''")}'`);
      if (location_type) parts.push(`location_type='${location_type.replace(/'/g, "''")}'`);
      const windowStart = `${snap.meta.lookupWindowStart}T00:00:00.0`;
      parts.push(`created_date >= '${windowStart}'`);
      const where = parts.join(" AND ");

      const countUrl = buildSodaUrl(sodaResourceUrl(NYC_DOMAIN, NYC_311_DATASET), {
        $select: "count(*) as cnt",
        $where: where,
      });

      const countResult = await fetchSocrataSlice({
        domain: NYC_DOMAIN,
        datasetId: NYC_311_DATASET,
        select: "count(*) as cnt",
        where,
        cacheKey: countUrl,
        snapshot: { date: snap.meta.builtAt, rows: [{ cnt: "0" }] },
      });

      const descUrl = buildSodaUrl(sodaResourceUrl(NYC_DOMAIN, NYC_311_DATASET), {
        $select: "descriptor, count(*) as cnt",
        $where: where,
        $group: "descriptor",
        $order: "cnt DESC",
        $limit: "10",
      });

      const descResult = await fetchSocrataSlice({
        domain: NYC_DOMAIN,
        datasetId: NYC_311_DATASET,
        select: "descriptor, count(*) as cnt",
        where,
        group: "descriptor",
        order: "cnt DESC",
        limit: 10,
        cacheKey: descUrl,
        snapshot: { date: snap.meta.builtAt, rows: [] },
      });

      const closings = snap.recentClosings?.[complaint_type]?.[agencyCode] ?? [];

      const median = await medianDaysToClose(where, snap);

      return {
        ok: true,
        agency: agencyCode,
        complaint_type,
        descriptor: descriptor || null,
        borough: borough || null,
        location_type: location_type || null,
        count: Number(countResult.rows[0]?.cnt ?? 0),
        descriptors: descResult.rows,
        recent_closings: closings,
        median_days_to_close: median,
        data_label:
          countResult.source === "snapshot"
            ? `Saved copy from ${countResult.snapshotDate}`
            : `NYC Open Data through ${snap.meta.builtAt}`,
        query_url: countUrl,
      };
    },

    getState() {
      return { agency: agencyCode };
    },
  };
}

async function medianDaysToClose(where, snap) {
  const durationWhere = `${where} AND closed_date IS NOT NULL`;
  const url = buildSodaUrl(sodaResourceUrl(NYC_DOMAIN, NYC_311_DATASET), {
    $select: "created_date, closed_date",
    $where: durationWhere,
    $limit: "3000",
  });
  const result = await fetchSocrataSlice({
    domain: NYC_DOMAIN,
    datasetId: NYC_311_DATASET,
    select: "created_date, closed_date",
    where: durationWhere,
    limit: 3000,
    cacheKey: url,
    snapshot: { date: snap.meta.builtAt, rows: [] },
  });
  const days = [];
  for (const row of result.rows) {
    const created = Date.parse(row.created_date);
    const closed = Date.parse(row.closed_date);
    if (!Number.isFinite(created) || !Number.isFinite(closed)) continue;
    const d = (closed - created) / 86_400_000;
    if (d >= 0 && d < 2000) days.push(d);
  }
  if (!days.length) return null;
  days.sort((a, b) => a - b);
  return days[Math.floor(days.length / 2)];
}