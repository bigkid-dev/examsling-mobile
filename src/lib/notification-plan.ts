/**
 * Works out WHICH notifications should be on the phone's schedule.
 *
 * Kept apart from notifications.ts on purpose: this half is pure, so the rules
 * that actually matter -- never schedule the past, never double-book the same
 * reminder, stay inside Android's alarm budget -- can be tested without a
 * device or the expo-notifications native module.
 */
import type { ParentNotice } from "./store";

export type PlannedNotification = {
  /** Stable per (notice, date), so re-planning produces the same set. */
  key: string;
  noticeId: string;
  title: string;
  body: string;
  at: Date;
};

/**
 * Android caps how many alarms a single app may hold (historically 500); a
 * school's term of reminders is far below that, but a corrupt feed should not
 * be able to exhaust it either. The old Capacitor build used 60; same here.
 */
export const MAX_SCHEDULED = 60;

export function planScheduledNotices(
  notices: ParentNotice[],
  now: number = Date.now()
): PlannedNotification[] {
  const seen = new Set<string>();
  const out: PlannedNotification[] = [];

  for (const notice of notices) {
    for (const when of notice.schedules ?? []) {
      const at = new Date(when);
      // A date already past cannot be scheduled, and back-dating one makes
      // Android fire it the moment it is set -- which reads as a bug to the
      // parent, not a reminder.
      if (Number.isNaN(at.getTime()) || at.getTime() <= now) continue;

      const key = `${notice.id}@${when}`;
      if (seen.has(key)) continue; // the same reminder listed twice
      seen.add(key);

      out.push({
        key,
        noticeId: notice.id,
        title: notice.title,
        body: notice.message,
        at,
      });
    }
  }

  // Soonest first, so the cap drops the most distant reminders rather than
  // whichever happened to be last in the feed.
  out.sort((a, b) => a.at.getTime() - b.at.getTime());
  return out.slice(0, MAX_SCHEDULED);
}
