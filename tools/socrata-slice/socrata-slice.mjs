/**
 * Zero-dependency Socrata SODA client with in-memory cache, timeout, and snapshot fallback.
 */

const DEFAULT_TIMEOUT_MS = 8_000;

/** @type {Map<string, { at: number, body: unknown }>} */
const sessionCache = new Map();

/**
 * @param {string} domain e.g. data.cityofnewyork.us
 * @param {string} datasetId e.g. erm2-nwe9
 */
export function sodaResourceUrl(domain, datasetId) {
  return `https://${domain}/resource/${datasetId}.json`;
}

/**
 * @param {string} baseUrl
 * @param {Record<string, string>} params
 */
export function buildSodaUrl(baseUrl, params) {
  const url = new URL(baseUrl);
  for (const [key, value] of Object.entries(params)) {
    url.searchParams.set(key, value);
  }
  return url.href;
}

/**
 * @param {{
 *   domain: string,
 *   datasetId: string,
 *   select?: string,
 *   where?: string,
 *   group?: string,
 *   order?: string,
 *   limit?: number,
 *   offset?: number,
 *   timeoutMs?: number,
 *   cacheKey?: string,
 *   snapshot?: { date: string, rows: unknown },
 *   requiredFields?: string[],
 * }} options
 */
export async function fetchSocrataSlice(options) {
  const {
    domain,
    datasetId,
    select,
    where,
    group,
    order,
    limit,
    offset,
    timeoutMs = DEFAULT_TIMEOUT_MS,
    cacheKey,
    snapshot,
    requiredFields = [],
  } = options;

  const baseUrl = sodaResourceUrl(domain, datasetId);
  const params = {};
  if (select) params.$select = select;
  if (where) params.$where = where;
  if (group) params.$group = group;
  if (order) params.$order = order;
  if (limit != null) params.$limit = String(limit);
  if (offset != null) params.$offset = String(offset);

  const url = buildSodaUrl(baseUrl, params);
  const key = cacheKey ?? url;

  const cached = sessionCache.get(key);
  if (cached) {
    return { source: "cache", url, rows: cached.body };
  }

  try {
    const rows = await fetchJsonWithTimeout(url, timeoutMs);
    validateRows(rows, requiredFields);
    sessionCache.set(key, { at: Date.now(), body: rows });
    return { source: "live", url, rows };
  } catch (liveError) {
    if (!snapshot?.rows) {
      throw liveError;
    }
    validateRows(snapshot.rows, requiredFields);
    return {
      source: "snapshot",
      snapshotDate: snapshot.date,
      url,
      rows: snapshot.rows,
      liveError: liveError instanceof Error ? liveError.message : String(liveError),
    };
  }
}

/**
 * @param {string} url
 * @param {number} timeoutMs
 */
async function fetchJsonWithTimeout(url, timeoutMs) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const response = await fetch(url, {
      signal: controller.signal,
      headers: { Accept: "application/json" },
    });
    if (!response.ok) {
      throw new Error(`Socrata answered ${response.status} for ${url}`);
    }
    const body = await response.json();
    if (!Array.isArray(body)) {
      throw new Error("Socrata response was not a JSON array.");
    }
    return body;
  } finally {
    clearTimeout(timer);
  }
}

/**
 * @param {unknown} rows
 * @param {string[]} requiredFields
 */
function validateRows(rows, requiredFields) {
  if (!Array.isArray(rows)) {
    throw new Error("Expected an array of rows.");
  }
  if (requiredFields.length === 0 || rows.length === 0) {
    return;
  }
  const first = rows[0];
  if (typeof first !== "object" || first === null) {
    throw new Error("Row was not an object.");
  }
  for (const field of requiredFields) {
    if (!(field in first)) {
      throw new Error(`Missing field ${field} in Socrata row.`);
    }
  }
}

/** Clear in-memory cache (for tests). */
export function clearSocrataSessionCache() {
  sessionCache.clear();
}