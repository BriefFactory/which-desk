#!/usr/bin/env node
/**
 * Build dated NYC 311 snapshot for Which Desk (aggregates, keywords, sample closings).
 */
import { writeFile, mkdir } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { fetchSocrataSlice } from "../tools/socrata-slice/socrata-slice.mjs";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.join(__dirname, "..");
const OUT = path.join(ROOT, "data", "nyc311-snapshot.json");

const DOMAIN = "data.cityofnewyork.us";
const DATASET = "erm2-nwe9";
const SPLIT_SINCE = "2025-12-01T00:00:00";
const WINDOW_MONTHS = 12;

function windowStartIso() {
  const d = new Date();
  d.setUTCHours(0, 0, 0, 0);
  d.setUTCMonth(d.getUTCMonth() - WINDOW_MONTHS);
  return d.toISOString().replace(/\.\d{3}Z$/, ".0");
}

async function soda(parts, timeoutMs = 120_000) {
  const result = await fetchSocrataSlice({
    domain: DOMAIN,
    datasetId: DATASET,
    timeoutMs,
    ...parts,
  });
  if (result.source === "snapshot") {
    throw new Error("Cannot build snapshot using an old snapshot as live source.");
  }
  return { rows: result.rows, url: result.url };
}

function countField(row, field = "cnt") {
  return Number(row[field] ?? row.count ?? 0);
}

async function agencyCounts(where) {
  const { rows, url } = await soda({
    select: "agency, count(*) as cnt",
    where,
    group: "agency",
    order: "cnt DESC",
  });
  return { rows, url };
}

async function main() {
  const builtAt = new Date().toISOString().slice(0, 10);
  const lookupSince = windowStartIso();

  console.log("Fetching split aggregates since", SPLIT_SINCE);
  const splitAgg = await soda({
    select: "complaint_type, agency, count(*) as cnt",
    where: `created_date >= '${SPLIT_SINCE}'`,
    group: "complaint_type, agency",
    order: "complaint_type",
  });

  /** @type {Map<string, {agency:string,cnt:number}[]>} */
  const byType = new Map();
  for (const row of splitAgg.rows) {
    const type = row.complaint_type;
    if (!type) continue;
    if (!byType.has(type)) byType.set(type, []);
    byType.get(type).push({ agency: row.agency, cnt: countField(row) });
  }

  const splitComplaintTypes = [];
  let splitTypeCount = 0;
  let totalComplaintTypes = 0;
  for (const [complaintType, agencies] of byType.entries()) {
    totalComplaintTypes += 1;
    const unique = [...new Set(agencies.map((a) => a.agency))];
    if (unique.length > 1) {
      splitTypeCount += 1;
      splitComplaintTypes.push({
        complaint_type: complaintType,
        agencies: agencies.sort((a, b) => b.cnt - a.cnt),
        total: agencies.reduce((s, a) => s + a.cnt, 0),
      });
    }
  }
  splitComplaintTypes.sort((a, b) => b.total - a.total);

  console.log("Fetching lookup-window aggregates since", lookupSince);
  const windowAgg = await soda({
    select: "complaint_type, agency, borough, descriptor, location_type, count(*) as cnt",
    where: `created_date >= '${lookupSince}'`,
    group: "complaint_type, agency, borough, descriptor, location_type",
    // Socrata returns 1,000 rows by default; the grouped window has over 2,000.
    limit: 50000,
  });

  function filterKeys(borough, locationType) {
    const keys = ["all"];
    const b = borough && borough !== "(none)" ? borough : null;
    const l = locationType && locationType !== "(none)" ? locationType : null;
    if (b) keys.push(`borough:${b}`);
    if (l) keys.push(`location:${l}`);
    if (b && l) keys.push(`borough:${b}|location:${l}`);
    return keys;
  }

  function addFilteredMetric(container, fk, subKey, n) {
    if (!container[fk]) container[fk] = {};
    container[fk][subKey] = (container[fk][subKey] ?? 0) + n;
  }

  /** @type {Record<string, unknown>} */
  const windowByType = {};
  for (const row of windowAgg.rows) {
    const ct = row.complaint_type;
    if (!ct) continue;
    if (!windowByType[ct]) {
      windowByType[ct] = {
        agencies: {},
        descriptors: {},
        location_types: {},
        filtered: {},
        filteredDescriptors: {},
        filteredLocationTypes: {},
      };
    }
    const bucket = windowByType[ct];
    const agency = row.agency ?? "UNKNOWN";
    const desc = row.descriptor ?? "(none)";
    const loc = row.location_type ?? "(none)";
    const borough = row.borough ?? "(none)";
    const n = countField(row);
    bucket.agencies[agency] = (bucket.agencies[agency] ?? 0) + n;
    const descKey = `${agency}|${desc}`;
    bucket.descriptors[descKey] = (bucket.descriptors[descKey] ?? 0) + n;
    const locKey = `${agency}|${loc}`;
    bucket.location_types[locKey] = (bucket.location_types[locKey] ?? 0) + n;
    for (const fk of filterKeys(borough, loc)) {
      addFilteredMetric(bucket.filtered, fk, agency, n);
      addFilteredMetric(bucket.filteredDescriptors, fk, descKey, n);
      addFilteredMetric(bucket.filteredLocationTypes, fk, locKey, n);
    }
  }

  console.log("Building keyword table from descriptors");
  const keywordRows = await soda({
    select: "complaint_type, descriptor, count(*) as cnt",
    where: `created_date >= '${lookupSince}' AND descriptor IS NOT NULL`,
    group: "complaint_type, descriptor",
    order: "cnt DESC",
    limit: 50000,
  });

  const stop = new Set([
    "the", "and", "for", "with", "from", "that", "this", "not", "was", "are", "has", "had",
    "into", "upon", "your", "you", "all", "one", "two", "per", "via", "n/a", "na", "none",
  ]);

  /** @type {{terms:string[], complaint_type:string, descriptor?:string, weight:number}[]} */
  const keywords = [];
  const seen = new Set();
  for (const row of keywordRows.rows) {
    const ct = row.complaint_type;
    const descriptor = row.descriptor;
    if (!ct || !descriptor) continue;
    const tokens = descriptor
      .toLowerCase()
      .replace(/[^a-z0-9\s]/g, " ")
      .split(/\s+/)
      .filter((t) => t.length > 2 && !stop.has(t));
  for (const term of tokens) {
      const key = `${term}|${ct}|${descriptor}`;
      if (seen.has(key)) continue;
      seen.add(key);
      keywords.push({
        terms: [term],
        complaint_type: ct,
        descriptor,
        weight: countField(row),
      });
    }
  }
  keywords.sort((a, b) => b.weight - a.weight);
  const keywordsTrimmed = keywords.slice(0, 2500);

  console.log("Sampling recent closings");
  const closingSamples = await soda({
    select:
      "complaint_type, agency, descriptor, resolution_description, closed_date, borough",
    where: `created_date >= '${lookupSince}' AND closed_date IS NOT NULL AND resolution_description IS NOT NULL`,
    order: "closed_date DESC",
    limit: 2000,
  });

  /** @type {Record<string, Record<string, unknown[]>>} */
  // The newest 2,000 closed requests cover only a few days, so split complaint
  // types get their own query for recent closings per agency.
  for (const split of splitComplaintTypes) {
    const ct = split.complaint_type;
    const extra = await soda({
      select:
        "complaint_type, agency, descriptor, resolution_description, closed_date, borough",
      where: `complaint_type='${ct.replace(/'/g, "''")}' AND created_date >= '${lookupSince}' AND closed_date IS NOT NULL AND resolution_description IS NOT NULL`,
      order: "closed_date DESC",
      limit: 400,
    });
    closingSamples.rows.push(...extra.rows);
  }

  const recentClosings = {};
  for (const row of closingSamples.rows) {
    const ct = row.complaint_type;
    const agency = row.agency;
    if (!ct || !agency) continue;
    if (!recentClosings[ct]) recentClosings[ct] = {};
    if (!recentClosings[ct][agency]) recentClosings[ct][agency] = [];
    const closing = {
      closed_date: row.closed_date,
      descriptor: row.descriptor,
      resolution_description: row.resolution_description,
      borough: row.borough,
    };
    recentClosings[ct][agency].push(closing);
  }
  for (const ct of Object.keys(recentClosings)) {
    for (const agency of Object.keys(recentClosings[ct])) {
      const seen = new Set();
      const unique = [];
      for (const row of recentClosings[ct][agency]) {
        const key = `${row.closed_date}|${row.resolution_description}`;
        if (seen.has(key)) continue;
        seen.add(key);
        unique.push(row);
        if (unique.length >= 3) break;
      }
      recentClosings[ct][agency] = unique;
    }
  }

  const verify = {};
  for (const ct of ["Plumbing", "Abandoned Vehicle", "Asbestos"]) {
    const { rows, url } = await agencyCounts(
      `complaint_type='${ct.replace(/'/g, "''")}' AND created_date >= '${SPLIT_SINCE}'`,
    );
    verify[ct] = { rows, url };
  }

  const snapshot = {
    meta: {
      builtAt,
      splitSince: SPLIT_SINCE.slice(0, 10),
      lookupWindowStart: lookupSince.slice(0, 10),
      dataset: DATASET,
      domain: DOMAIN,
      splitComplaintTypeCount: splitTypeCount,
      complaintTypeCount: totalComplaintTypes,
    },
    splitComplaintTypes,
    lookupWindow: windowByType,
    keywords: keywordsTrimmed,
    recentClosings,
    verificationSinceSplit: verify,
  };

  await mkdir(path.dirname(OUT), { recursive: true });
  await writeFile(OUT, JSON.stringify(snapshot));
  const siteOut = path.join(ROOT, "site", "data", "nyc311-snapshot.json");
  await mkdir(path.dirname(siteOut), { recursive: true });
  await writeFile(siteOut, JSON.stringify(snapshot));
  console.log("Wrote", OUT, "and", siteOut, "size", (JSON.stringify(snapshot).length / 1e6).toFixed(2), "MB");
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});