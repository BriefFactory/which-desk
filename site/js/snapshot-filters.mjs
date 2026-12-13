/**
 * Build a snapshot filter key for borough and location_type filters.
 * @param {string | null | undefined} borough
 * @param {string | null | undefined} locationType
 */
export function snapshotFilterKey(borough, locationType) {
  const parts = [];
  if (borough) parts.push(`borough:${borough}`);
  if (locationType) parts.push(`location:${locationType}`);
  return parts.length ? parts.join("|") : "all";
}

/**
 * @param {{ agencies?: Record<string, number>, filtered?: Record<string, Record<string, number>> }} bucket
 * @param {string} filterKey
 */
export function agenciesFromSnapshotBucket(bucket, filterKey) {
  if (!bucket) return [];
  const filtered = bucket.filtered?.[filterKey];
  if (filtered) {
    return Object.entries(filtered).map(([agency, cnt]) => ({ agency, cnt: String(cnt) }));
  }
  if (filterKey === "all" && bucket.agencies) {
    return Object.entries(bucket.agencies).map(([agency, cnt]) => ({ agency, cnt: String(cnt) }));
  }
  return [];
}