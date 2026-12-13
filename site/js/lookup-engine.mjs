import {
  fetchAgencyCounts,
  keywordTable,
  lookupWindowBucket,
  lookupWindowStartFromMeta,
  recentClosingsFromSnapshot,
  snapshotMeta,
  splitRowForType,
} from "./nyc311.mjs";
import { formatDataLabel } from "./data-label.mjs";
import { snapshotFilterKey } from "./snapshot-filters.mjs";

/**
 * @param {string} text
 * @param {string[]} terms
 */
function textMatchesTerm(text, terms) {
  const lower = text.toLowerCase();
  return terms.some((t) => hasTerm(lower, t));
}

const PHRASE_MATCHES = [
  { terms: ["plumbing", "toilet", "toilets", "drain", "drains", "drainage", "clogged", "clog", "sink", "faucet", "pipe leak", "water supply"], complaint_type: "Plumbing" },
  { terms: ["abandoned vehicle", "abandoned car", "abandoned vehicles", "derelict car", "no plates", "without plates", "no license plate", "missing plates"], complaint_type: "Abandoned Vehicle" },
  { terms: ["asbestos"], complaint_type: "Asbestos" },
  { terms: ["encampment", "encampments", "homeless camp", "tent city"], complaint_type: "Encampment" },
  { terms: ["elevator", "elevators"], complaint_type: "Elevator" },
  { terms: ["graffiti"], complaint_type: "Graffiti" },
];

const MANUAL_BOOSTS = [
  { terms: ["leak", "leaks", "leaking", "pooling", "bathroom"], complaint_type: "Plumbing", weight: 40000 },
  { terms: ["abandoned", "vehicle", "plate", "plates"], complaint_type: "Abandoned Vehicle", weight: 40000 },
];

function escapeRegExp(s) {
  return s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

const termPatterns = new Map();

function hasTerm(lower, term) {
  let re = termPatterns.get(term);
  if (!re) {
    re = new RegExp("(^|[^a-z0-9])" + escapeRegExp(term.toLowerCase()) + "($|[^a-z0-9])");
    termPatterns.set(term, re);
  }
  return re.test(lower);
}

/**
 * @param {string} description
 * @param {{terms:string[], complaint_type:string, descriptor?:string, weight:number}[]} keywords
 */
export function matchComplaint(description, keywords) {
  const lowerText = description.toLowerCase();
  for (const row of PHRASE_MATCHES) {
    if (row.terms.some((t) => hasTerm(lowerText, t))) {
      return row.complaint_type;
    }
  }
  const scores = new Map();
  for (const row of MANUAL_BOOSTS) {
    if (!textMatchesTerm(description, row.terms)) continue;
    scores.set(row.complaint_type, (scores.get(row.complaint_type) ?? 0) + row.weight);
  }
  for (const row of keywords) {
    if (!textMatchesTerm(description, row.terms)) continue;
    const key = row.complaint_type;
    scores.set(key, (scores.get(key) ?? 0) + row.weight);
  }
  if (scores.size === 0) {
    return null;
  }
  let best = null;
  let bestScore = -1;
  for (const [complaint_type, score] of scores) {
    if (score > bestScore) {
      bestScore = score;
      best = complaint_type;
    }
  }
  return best;
}

/**
 * Highest-weight keyword descriptor whose terms appear in the visitor text.
 */
export function matchDescriptorForText(text, complaintType, keywords) {
  let bestDesc = null;
  let bestWeight = 0;
  for (const row of keywords) {
    if (row.complaint_type !== complaintType || !row.descriptor) continue;
    if (!textMatchesTerm(text, row.terms)) continue;
    if (row.weight > bestWeight) {
      bestWeight = row.weight;
      bestDesc = row.descriptor;
    }
  }
  return bestDesc;
}

export function agencyShares(agencyRows) {
  const parsed = agencyRows.map((r) => ({
    agency: r.agency,
    agency_name: r.agency_name,
    count: Number(r.cnt ?? r.count ?? 0),
  }));
  const total = parsed.reduce((s, r) => s + r.count, 0) || 1;
  return parsed.map((r) => ({
    ...r,
    share: r.count / total,
  }));
}

/**
 * @param {Record<string, number>} descriptorMap keys agency|descriptor
 * @param {string} agency
 */
export function topDescriptorsForAgency(descriptorMap, agency, limit = 8) {
  const rows = [];
  for (const [key, count] of Object.entries(descriptorMap ?? {})) {
    const [ag, desc] = key.split("|");
    if (ag !== agency) continue;
    rows.push({ descriptor: desc, count });
  }
  rows.sort((a, b) => b.count - a.count);
  return rows.slice(0, limit);
}

/**
 * Full lookup used by the page and site actions.
 */
export async function runLookup({ text, borough, location_type: locationType }) {
  if (!text || !text.trim()) {
    return { ok: false, reason: "Describe the problem in the text box." };
  }
  const meta = await snapshotMeta();
  const windowStart = lookupWindowStartFromMeta(meta);
  const keywords = await keywordTable();
  const complaintType = matchComplaint(text, keywords);
  if (!complaintType) {
    const { listSplitComplaintTypes } = await import("./nyc311.mjs");
    return {
      ok: false,
      reason: "No complaint type matched those words.",
      split_types: await listSplitComplaintTypes(),
    };
  }

  const filters = { borough: borough || null, location_type: locationType || null };
  const filterKey = snapshotFilterKey(filters.borough, filters.location_type);
  const counts = await fetchAgencyCounts(complaintType, windowStart, filters);
  const shares = agencyShares(counts.rows);
  const split = await splitRowForType(complaintType);
  const bucket = await lookupWindowBucket(complaintType, filterKey);

  const matchedDescriptor = matchDescriptorForText(text, complaintType, keywords);

  const agencies = [];
  for (const row of shares) {
    const closings = await recentClosingsFromSnapshot(complaintType, row.agency, filters);
    agencies.push({
      agency: row.agency,
      agency_name: row.agency_name,
      count: row.count,
      share: row.share,
      descriptors: topDescriptorsForAgency(bucket?.descriptors ?? {}, row.agency),
      recent_closings: closings,
    });
  }

  const snapshotDate = counts.snapshotDate ?? meta.builtAt;

  return {
    ok: true,
    complaint_type: complaintType,
    matched_descriptor: matchedDescriptor,
    borough: filters.borough,
    location_type: filters.location_type,
    window_start: meta.lookupWindowStart,
    data_label: formatDataLabel(counts.source, snapshotDate),
    query_url: counts.queryUrl,
    agencies,
    is_split: (split?.agencies?.length ?? 0) > 1,
    split_note:
      shares.length > 1
        ? null
        : "Only one agency received this complaint type in the window.",
    source: counts.source,
  };
}

export async function buildSplitView(complaintType) {
  const meta = await snapshotMeta();
  const bucket = await lookupWindowBucket(complaintType, "all");
  if (!bucket) {
    return { ok: false, reason: "No data for that complaint type in the snapshot." };
  }
  const agencies = Object.keys(bucket.agencies ?? {});
  if (agencies.length < 2) {
    return { ok: false, reason: "That complaint type did not split across agencies in this window." };
  }
  const byAgency = {};
  const fullBucket = await lookupWindowBucket(complaintType, "all");
  for (const agency of agencies) {
    byAgency[agency] = {
      descriptors: topDescriptorsForAgency(fullBucket?.descriptors ?? {}, agency, 15),
      location_types: topDescriptorsForAgency(fullBucket?.location_types ?? {}, agency, 10).map((r) => ({
        location_type: r.descriptor,
        count: r.count,
      })),
    };
  }
  const sameDescriptorAcross = findAmbiguousDescriptor(byAgency);
  return {
    ok: true,
    complaint_type: complaintType,
    window_start: meta.lookupWindowStart,
    agencies: byAgency,
    ambiguous_note: sameDescriptorAcross
      ? "The data shows the same descriptor with more than one agency. The public records do not show the rule that picks one."
      : null,
  };
}

function findAmbiguousDescriptor(byAgency) {
  const descToAgencies = new Map();
  for (const [agency, block] of Object.entries(byAgency)) {
    for (const row of block.descriptors) {
      const set = descToAgencies.get(row.descriptor) ?? new Set();
      set.add(agency);
      descToAgencies.set(row.descriptor, set);
    }
  }
  for (const agencies of descToAgencies.values()) {
    if (agencies.size > 1) return true;
  }
  return false;
}