import { buildSplitView, runLookup } from "./lookup-engine.mjs";
import { peerRequestPayload, stripPersonalFromText } from "./strip-personal.mjs";

const NOTES_KEY = "which-desk-followup-notes";
const PEER_LOG_KEY = "which-desk-peer-log";

function readPeerLog() {
  try {
    const raw = sessionStorage.getItem(PEER_LOG_KEY);
    return raw ? JSON.parse(raw) : [];
  } catch {
    return [];
  }
}

/**
 * Page state and operations for Which Desk.
 */
export class DeskPage {
  constructor() {
    this.lookupResult = null;
    this.splitType = null;
    this.peerLog = [];
  }

  static page = new DeskPage();

  getState() {
    return {
      lookup: this.lookupResult,
      split_type: this.splitType,
      saved_notes: DeskPage.readNotes(),
      peer_log: typeof sessionStorage === "undefined" ? [...this.peerLog] : readPeerLog(),
    };
  }

  static readNotes() {
    try {
      const raw = localStorage.getItem(NOTES_KEY);
      return raw ? JSON.parse(raw) : [];
    } catch {
      return [];
    }
  }

  static writeNotes(notes) {
    localStorage.setItem(NOTES_KEY, JSON.stringify(notes));
  }

  async lookupProblem({ text, borough, location_type }) {
    const result = await runLookup({ text, borough, location_type });
    if (result.ok) {
      this.lookupResult = result;
    }
    return result;
  }

  async getSplit({ complaint_type }) {
    if (!complaint_type) {
      return { ok: false, reason: "complaint_type is required." };
    }
    const result = await buildSplitView(complaint_type);
    if (result.ok) {
      this.splitType = complaint_type;
    }
    return result;
  }

  async getRecentClosings({ complaint_type, agency }) {
    if (!complaint_type || !agency) {
      return { ok: false, reason: "complaint_type and agency are required." };
    }
    const mod = await import("./nyc311.mjs");
    const rows = await mod.recentClosingsFromSnapshot(complaint_type, agency);
    return { ok: true, complaint_type, agency, closings: rows };
  }

  saveFollowupNote({ agency, complaint_type, note, source_url }) {
    if (!note?.trim()) {
      return { ok: false, reason: "Write a short note first." };
    }
    if (!agency || !complaint_type) {
      return { ok: false, reason: "agency and complaint_type are required." };
    }
    const entry = {
      id: crypto.randomUUID(),
      saved_at: new Date().toISOString(),
      agency,
      complaint_type,
      note: note.trim().slice(0, 500),
      source_url: source_url ?? null,
    };
    const notes = DeskPage.readNotes();
    notes.unshift(entry);
    DeskPage.writeNotes(notes.slice(0, 50));
    return { ok: true, entry, notes: DeskPage.readNotes() };
  }

  getPageState() {
    return { ok: true, ...this.getState() };
  }

  /** For assistant peer calls: safe request string. */
  buildPeerRequestText(fields) {
    const payload = peerRequestPayload(fields);
    return stripPersonalFromText(
      `complaint_type=${payload.complaint_type}; descriptor=${payload.descriptor}; borough=${payload.borough}; location_type=${payload.location_type}`,
    );
  }

  logPeerCall(entry) {
    const row = { ...entry, at: new Date().toISOString() };
    this.peerLog.push(row);
    try {
      const log = readPeerLog();
      log.push(row);
      sessionStorage.setItem(PEER_LOG_KEY, JSON.stringify(log.slice(-50)));
    } catch {
      // Storage unavailable; the in-memory log still records the call.
    }
  }
}

export const App = { page: DeskPage.page };