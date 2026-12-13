/**
 * @param {Array<{ closed_date?: string, resolution_description?: string, descriptor?: string, borough?: string }>} rows
 * @param {number} limit
 */
export function dedupeClosings(rows, limit = 3) {
  const seen = new Set();
  const out = [];
  for (const row of rows) {
    const key = `${row.closed_date ?? ""}|${row.resolution_description ?? ""}|${row.descriptor ?? ""}`;
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(row);
    if (out.length >= limit) break;
  }
  return out;
}