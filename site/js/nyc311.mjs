import { NYC_DOMAIN, NYC_311_DATASET, siteBaseUrl } from "./config.mjs";
import { fetchSocrataSlice, buildSodaUrl, sodaResourceUrl } from "./lib/socrata-slice.mjs";
import { dedupeClosings } from "./dedupe-closings.mjs";
import { agenciesFromSnapshotBucket, snapshotFilterKey } from "./snapshot-filters.mjs";
import { buildLookupWhere } from "./query-where.mjs";

let snapshotPromise;

async function loadSnapshot() {
  if (!snapshotPromise) {
    const url = new URL("data/nyc311-snapshot.json", siteBaseUrl()).href;
    snapshotPromise = fetch(url).then(async (r) => {
      if (!r.ok) throw new Error(`Snapshot missing (${r.status})`);
      return r.json();
    });
  }
  return snapshotPromise;
}

export async function snapshotMeta() {
  const snap = await loadSnapshot();
  return snap.meta;
}

function sodaQueryUrl(parts) {
  const base = sodaResourceUrl(NYC_DOMAIN, NYC_311_DATASET);
  const params = {};
  if (parts.select) params.$select = parts.select;
  if (parts.where) params.$where = parts.where;
  if (parts.group) params.$group = parts.group;
  if (parts.order) params.$order = parts.order;
  if (parts.limit != null) params.$limit = String(parts.limit);
  return buildSodaUrl(base, params);
}

export function lookupWindowStartFromMeta(meta) {
  return `${meta.lookupWindowStart}T00:00:00.0`;
}

/**
 * @param {string} complaintType
 * @param {string} windowStartIso
 * @param {{ borough?: string | null, location_type?: string | null }} filters
 */
export async function fetchAgencyCounts(complaintType, windowStartIso, filters = {}) {
  const snap = await loadSnapshot();
  const where = buildLookupWhere({
    complaintType,
    windowStartIso,
    borough: filters.borough,
    location_type: filters.location_type,
  });
  const filterKey = snapshotFilterKey(filters.borough, filters.location_type);
  const bucket = snap.lookupWindow?.[complaintType];
  const fallbackRows = agenciesFromSnapshotBucket(bucket, filterKey);

  const url = sodaQueryUrl({
    select: "agency, agency_name, count(*) as cnt",
    where,
    group: "agency, agency_name",
    order: "cnt DESC",
  });

  const snapshotFallback =
    fallbackRows.length > 0
      ? { date: snap.meta.builtAt, rows: fallbackRows.map((r) => ({ ...r, agency_name: r.agency_name ?? r.agency })) }
      : filterKey === "all" && bucket?.agencies
        ? {
            date: snap.meta.builtAt,
            rows: Object.entries(bucket.agencies).map(([agency, cnt]) => ({ agency, cnt: String(cnt) })),
          }
        : undefined;

  const result = await fetchSocrataSlice({
    domain: NYC_DOMAIN,
    datasetId: NYC_311_DATASET,
    select: "agency, agency_name, count(*) as cnt",
    where,
    group: "agency, agency_name",
    order: "cnt DESC",
    cacheKey: url,
    snapshot: snapshotFallback,
    requiredFields: ["agency"],
  });
  return { ...result, queryUrl: url, filterKey };
}

export async function listSplitComplaintTypes() {
  const snap = await loadSnapshot();
  return snap.splitComplaintTypes.map((row) => row.complaint_type);
}

export async function splitRowForType(complaintType) {
  const snap = await loadSnapshot();
  return snap.splitComplaintTypes.find((r) => r.complaint_type === complaintType);
}

export async function keywordTable() {
  const snap = await loadSnapshot();
  return snap.keywords;
}

/**
 * @param {string} complaintType
 * @param {string} agency
 * @param {{ borough?: string | null }} [filters]
 */
export async function recentClosingsFromSnapshot(complaintType, agency, filters = {}) {
  const snap = await loadSnapshot();
  let rows = snap.recentClosings?.[complaintType]?.[agency] ?? [];
  if (filters.borough) {
    rows = rows.filter((r) => r.borough === filters.borough);
  }
  return dedupeClosings(rows, 3);
}

export async function lookupWindowBucket(complaintType, filterKey = "all") {
  const snap = await loadSnapshot();
  const bucket = snap.lookupWindow?.[complaintType];
  if (!bucket) return null;
  if (filterKey === "all") return bucket;
  return {
    agencies: bucket.filtered?.[filterKey] ?? {},
    descriptors: bucket.filteredDescriptors?.[filterKey] ?? {},
    location_types: bucket.filteredLocationTypes?.[filterKey] ?? {},
  };
}

export async function verificationCounts() {
  const snap = await loadSnapshot();
  return snap.verificationSinceSplit;
}