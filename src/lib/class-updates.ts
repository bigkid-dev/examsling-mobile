/**
 * Works out which class updates this device has not alerted on yet.
 *
 * Ported from the delivery half of parent-app/src/notifications.ts, minus
 * Capacitor. That file did two jobs — schedule future OS reminders, and post
 * whatever had just landed. This is the second job only, and it feeds the
 * in-app banner rather than the phone's notification tray.
 *
 * Why in-app at all: a phone suppresses its own banner while the app is in the
 * foreground, which is exactly when a parent is most likely to be looking. On
 * the web build there was no system notification whatsoever. Either way a
 * notice that arrived mid-session showed nothing until the parent happened to
 * open Class updates.
 *
 * "Class update" here means what the Home badge counts: school notices AND
 * teaching activity posts (see selectClassUpdateIds). Notices come first,
 * since a dated message from the school matters more than a lesson summary.
 */
import { selectActivities, selectNotices } from "./store";

export type ClassUpdate = {
  /** Stable across syncs; matches the id shape selectClassUpdateIds uses. */
  id: string;
  title: string;
  message: string;
  /** Drives the banner's accent: "info" | "warn" | … for notices. */
  type: string;
  kind: "notice" | "activity";
};

const DELIVERED_KEY = "parent_updates_delivered";
/** Mirrors the seen-ledger cap in store.ts: far more than a school posts a year. */
const LEDGER_CAP = 500;

function readDelivered(): Set<string> | null {
  try {
    const raw = localStorage.getItem(DELIVERED_KEY);
    if (raw === null) return null; // never run on this device
    const arr = JSON.parse(raw) as unknown;
    return new Set(Array.isArray(arr) ? arr.map(String) : []);
  } catch {
    return new Set();
  }
}

function writeDelivered(ids: Iterable<string>): void {
  try {
    localStorage.setItem(
      DELIVERED_KEY,
      JSON.stringify(Array.from(new Set(ids)).slice(-LEDGER_CAP))
    );
  } catch {
    // Storage unavailable. Without a ledger every sync would re-alert, so
    // treating delivery as done is the lesser evil over an alert loop.
  }
}

/** Everything currently visible to this child, newest-relevant first. */
function currentUpdates(classId?: string, arm?: string): ClassUpdate[] {
  const out: ClassUpdate[] = [];
  try {
    for (const n of selectNotices(classId, arm)) {
      out.push({
        id: `notice-${n.id}`,
        title: n.title,
        message: n.message,
        type: n.type || "info",
        kind: "notice",
      });
    }
  } catch {
    // A malformed notice must not stop activities from being seen.
  }
  try {
    for (const a of selectActivities(classId)) {
      out.push({
        id: a.id,
        title: a.topic || a.subject || "Class update",
        message: a.summary || a.subject || "",
        type: "info",
        kind: "activity",
      });
    }
  } catch {
    // ignore
  }
  return out;
}

/**
 * Returns the updates that have not been alerted on before, and records them
 * so they are not shown twice.
 *
 * The first run on a device records the existing backlog WITHOUT returning it:
 * a parent who has just signed in should not be handed a stack of banners for
 * things the school published months ago. That first-run branch is the reason
 * readDelivered distinguishes "no ledger" (null) from "empty ledger".
 *
 * Marking happens before the caller displays anything, deliberately — a crash
 * mid-render costs one missed banner, which is far better than a loop that
 * re-alerts the same notice on every sync.
 */
export function takeNewClassUpdates(classId?: string, arm?: string): ClassUpdate[] {
  const all = currentUpdates(classId, arm);
  const delivered = readDelivered();

  if (delivered === null) {
    writeDelivered(all.map((u) => u.id));
    return [];
  }

  const fresh = all.filter((u) => !delivered.has(u.id));
  if (fresh.length === 0) return [];

  writeDelivered([...delivered, ...fresh.map((u) => u.id)]);

  // Notices before activity posts, and never more than a screenful at once.
  fresh.sort((a, b) => (a.kind === b.kind ? 0 : a.kind === "notice" ? -1 : 1));
  return fresh.slice(0, 5);
}

/** Test/support hook: forget the ledger so the next sync re-alerts. */
export function resetDeliveredLedger(): void {
  try {
    localStorage.removeItem(DELIVERED_KEY);
  } catch {
    // nothing to do
  }
}
