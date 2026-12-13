#!/usr/bin/env node
/**
 * Small CLI for ad hoc Socrata reads using socrata-slice.
 * Usage: node cli.mjs --domain data.cityofnewyork.us --dataset erm2-nwe9 --where "complaint_type='Plumbing'" --select "agency,count(*) as cnt" --group agency
 */
import { fetchSocrataSlice } from "./socrata-slice.mjs";

function readArg(name) {
  const i = process.argv.indexOf(name);
  if (i === -1 || i === process.argv.length - 1) return undefined;
  return process.argv[i + 1];
}

const domain = readArg("--domain");
const datasetId = readArg("--dataset");
if (!domain || !datasetId) {
  console.error("Need --domain and --dataset");
  process.exit(1);
}

const result = await fetchSocrataSlice({
  domain,
  datasetId,
  select: readArg("--select"),
  where: readArg("--where"),
  group: readArg("--group"),
  order: readArg("--order"),
  limit: readArg("--limit") ? Number(readArg("--limit")) : undefined,
});

console.log(JSON.stringify(result, null, 2));