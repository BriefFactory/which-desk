# socrata-slice

Zero-dependency ES module for reading rows from a Socrata open data portal with:

- configurable timeout (default 8 seconds)
- in-memory cache for the current session
- optional dated snapshot fallback
- light row validation

MIT. Built by Brief Factory for the Which Desk project.

## Use in code

```javascript
import { fetchSocrataSlice } from "./socrata-slice.mjs";

const result = await fetchSocrataSlice({
  domain: "data.cityofnewyork.us",
  datasetId: "erm2-nwe9",
  select: "agency,count(*) as cnt",
  where: "complaint_type='Plumbing' AND created_date >= '2025-12-01T00:00:00'",
  group: "agency",
});
```

`result.source` is `live`, `cache`, or `snapshot`.

## CLI

```bash
node tools/socrata-slice/cli.mjs --domain data.cityofnewyork.us --dataset erm2-nwe9 \
  --select "agency,count(*) as cnt" --where "complaint_type='Plumbing'" --group agency
```

## Tests

```bash
node --test tools/socrata-slice/*.test.mjs
```