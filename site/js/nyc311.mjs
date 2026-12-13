import { NYC_DOMAIN, NYC_311_DATASET, siteBaseUrl } from "./config.mjs";
import { fetchSocrataSlice, buildSodaUrl, sodaResourceUrl } from "./lib/socrata-slice.mjs";

let snapshotPromise;

async function loadSnapshot() {
  if (!snapshotPromise) {
    const url = new URL("../data/nyc311-snapshot.json", siteBaseUrl()).href;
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
 * Agency counts for a complaint type in the lookup window.
 */
export async function fetchAgencyCounts(complaintType, windowStartIso) {
  const snap = await loadSnapshot();
  const where = `complaint_type='${complaintType.replace(/'/g, "''")}' AND created_date >= '${windowStartIso}'`;
  const url = sodaQueryUrl({
    select: "agency, agency_name, count(*) as cnt",
    where,
    group: "agency, agency_name",
    order: "cnt DESC",
  });
  const fallbackRows = snap.lookupWindow?.[complaintType]?.agencies
    ? Object.entries(snap.lookupWindow[complaintType].agencies).map(([agency, cnt]) => ({
        agency,
        cnt: String(cnt),
      }))
    : [];
  const result = await fetchSocrataSlice({
    domain: NYC_DOMAIN,
    datasetId: NYC_311_DATASET,
    select: "agency, agency_name, count(*) as cnt",
    where,
    group: "agency, agency_name",
    order: "cnt DESC",
    cacheKey: url,
    snapshot: fallbackRows.length ? { date: snap.meta.builtAt, rows: fallbackRows } : undefined,
    requiredFields: ["agency"],
  });
  return { ...result, queryUrl: url };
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

export async function recentClosingsFromSnapshot(complaintType, agency) {
  const snap = await loadSnapshot();
  return snap.recentClosings?.[complaintType]?.[agency] ?? [];
}

export async function lookupWindowBucket(complaintType) {
  const snap = await loadSnapshot();
  return snap.lookupWindow?.[complaintType] ?? null;
}

export async function verificationCounts() {
  const snap = await loadSnapshot();
  return snap.verificationSinceSplit;
}