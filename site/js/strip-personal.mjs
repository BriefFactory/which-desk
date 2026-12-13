/**
 * Remove street numbers and other patterns that might hold personal details before peer calls.
 * @param {string} text
 * @returns {string}
 */
export function stripPersonalFromText(text) {
  let out = text;
  out = out.replace(/\b\d{1,5}\s+[A-Za-z][A-Za-z0-9.\s]{2,40}\b/g, "[address removed]");
  out = out.replace(/\b(apt|apartment|unit|suite|#)\s*\.?\s*[A-Za-z0-9-]+\b/gi, "");
  out = out.replace(/\b[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}\b/gi, "[email removed]");
  out = out.replace(/\b\d{3}[-.\s]?\d{3}[-.\s]?\d{4}\b/g, "[phone removed]");
  return out.trim().replace(/\s{2,}/g, " ");
}

/**
 * Structured fields allowed on peer calls.
 * @param {{ complaint_type?: string, descriptor?: string, borough?: string, location_type?: string }} fields
 */
export function peerRequestPayload(fields) {
  return {
    complaint_type: fields.complaint_type ?? "",
    descriptor: fields.descriptor ?? "",
    borough: fields.borough ?? "",
    location_type: fields.location_type ?? "",
  };
}

/**
 * Sanitize string fields before an outbound peer network call.
 * @param {unknown} args tool arguments from the assistant
 */
export function sanitizePeerPayload(args) {
  if (args == null) return args;
  if (typeof args === "string") return stripPersonalFromText(args);
  if (typeof args !== "object") return args;
  const out = { ...args };
  for (const key of Object.keys(out)) {
    const value = out[key];
    if (typeof value === "string") {
      out[key] = stripPersonalFromText(value);
    }
  }
  return out;
}