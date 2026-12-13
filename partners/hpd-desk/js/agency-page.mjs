import { NYC_DOMAIN, NYC_311_DATASET } from "./config.mjs";
import { fetchSocrataSlice, buildSodaUrl, sodaResourceUrl } from "./socrata-slice.mjs";
import { formatDataLabel } from "./data-label.mjs";

// Median days to close uses the oldest-created rows first, up to this many closed
// requests, so the sample is stable and documented (not an unordered row cap).
const MEDIAN_SAMPLE_LIMIT = 10000;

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

      let countResult;
      try {
        countResult = await fetchSocrataSlice({
          domain: NYC_DOMAIN,
          datasetId: NYC_311_DATASET,
          select: "count(*) as cnt",
          where,
          cacheKey: countUrl,
        });
      } catch {
        countResult = { source: "snapshot", rows: [], liveError: "live query failed" };
      }

      const descUrl = buildSodaUrl(sodaResourceUrl(NYC_DOMAIN, NYC_311_DATASET), {
        $select: "descriptor, count(*) as cnt",
        $where: where,
        $group: "descriptor",
        $order: "cnt DESC",
        $limit: "10",
      });

      let descResult;
      try {
        descResult = await fetchSocrataSlice({
          domain: NYC_DOMAIN,
          datasetId: NYC_311_DATASET,
          select: "descriptor, count(*) as cnt",
          where,
          group: "descriptor",
          order: "cnt DESC",
          limit: 10,
          cacheKey: descUrl,
        });
      } catch {
        descResult = { source: "snapshot", rows: [], liveError: "live query failed" };
      }

      const closings = snap.recentClosings?.[complaint_type]?.[agencyCode] ?? [];
      const liveFailed =
        countResult.source === "snapshot" && countResult.liveError && !countResult.rows?.length;

      let median = null;
      let median_note = null;
      if (!liveFailed) {
        const medianResult = await medianDaysToClose(where);
        median = medianResult.median;
        median_note = medianResult.note;
      }

      const countUnavailable = liveFailed || (countResult.source === "snapshot" && countResult.liveError);
      const snapshotDate = countResult.snapshotDate ?? snap.meta.builtAt;

      return {
        ok: true,
        agency: agencyCode,
        complaint_type,
        descriptor: descriptor || null,
        borough: borough || null,
        location_type: location_type || null,
        count: countUnavailable ? null : Number(countResult.rows[0]?.cnt ?? 0),
        count_status: countUnavailable ? "unavailable" : "ok",
        descriptors: descResult.rows ?? [],
        recent_closings: closings,
        median_days_to_close: median,
        median_sample_note: median_note,
        data_label: formatDataLabel(countUnavailable ? "snapshot" : countResult.source, snapshotDate),
        query_url: countUrl,
      };
    },

    getState() {
      return { agency: agencyCode };
    },
  };
}

async function medianDaysToClose(where) {
  const durationWhere = `${where} AND closed_date IS NOT NULL`;
  const url = buildSodaUrl(sodaResourceUrl(NYC_DOMAIN, NYC_311_DATASET), {
    $select: "created_date, closed_date",
    $where: durationWhere,
    $order: "created_date ASC",
    $limit: String(MEDIAN_SAMPLE_LIMIT),
  });
  let result;
  try {
    result = await fetchSocrataSlice({
      domain: NYC_DOMAIN,
      datasetId: NYC_311_DATASET,
      select: "created_date, closed_date",
      where: durationWhere,
      order: "created_date ASC",
      limit: MEDIAN_SAMPLE_LIMIT,
      cacheKey: url,
    });
  } catch {
    return { median: null, note: null };
  }
  const days = [];
  for (const row of result.rows) {
    const created = Date.parse(row.created_date);
    const closed = Date.parse(row.closed_date);
    if (!Number.isFinite(created) || !Number.isFinite(closed)) continue;
    const d = (closed - created) / 86_400_000;
    if (d >= 0 && d < 2000) days.push(d);
  }
  if (!days.length) {
    return { median: null, note: `No closed rows in sample (limit ${MEDIAN_SAMPLE_LIMIT}, ordered by created_date).` };
  }
  days.sort((a, b) => a - b);
  const note = `Median of ${days.length} closed requests (oldest created first, max ${MEDIAN_SAMPLE_LIMIT}).`;
  return { median: days[Math.floor(days.length / 2)], note };
}