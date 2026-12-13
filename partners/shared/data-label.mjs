/**
 * @param {"live"|"cache"|"snapshot"} source
 * @param {string | undefined} snapshotDate from meta.builtAt or snapshot fallback date
 */
export function formatDataLabel(source, snapshotDate) {
  if (source === "live" || source === "cache") {
    const today = new Date().toISOString().slice(0, 10);
    return `Live NYC Open Data (queried ${today})`;
  }
  return `Saved snapshot through ${snapshotDate ?? "unknown date"}`;
}