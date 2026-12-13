/**
 * @param {{
 *   complaintType: string,
 *   windowStartIso: string,
 *   borough?: string | null,
 *   location_type?: string | null,
 * }} opts
 */
export function buildLookupWhere(opts) {
  const parts = [
    `complaint_type='${opts.complaintType.replace(/'/g, "''")}'`,
    `created_date >= '${opts.windowStartIso}'`,
  ];
  if (opts.borough) {
    parts.push(`borough='${opts.borough.replace(/'/g, "''")}'`);
  }
  if (opts.location_type) {
    parts.push(`location_type='${opts.location_type.replace(/'/g, "''")}'`);
  }
  return parts.join(" AND ");
}