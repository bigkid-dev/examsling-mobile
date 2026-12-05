/**
 * Scheduling rules worth protecting: a past date must never be scheduled
 * (Android fires those immediately, which reads as a bug), duplicates must
 * collapse, and the cap must drop the furthest-out reminders rather than
 * arbitrary ones.
 *
 * Run via: npm test
 */
import assert from "node:assert/strict";
import test from "node:test";

const { planScheduledNotices, MAX_SCHEDULED } = await import("../src/lib/notification-plan.ts");

const NOW = Date.parse("2026-12-02T09:00:00.000Z");
const iso = (offsetMs) => new Date(NOW + offsetMs).toISOString();
const HOUR = 3600_000;

const notice = (id, schedules, title = `Notice ${id}`) => ({
  id,
  title,
  message: `${title} body`,
  type: "info",
  schedules,
  receivedAt: iso(-HOUR),
});

test("future reminders are planned", () => {
  const plan = planScheduledNotices([notice("n1", [iso(HOUR)])], NOW);
  assert.equal(plan.length, 1);
  assert.equal(plan[0].noticeId, "n1");
  assert.equal(plan[0].title, "Notice n1");
});

test("past and present reminders are dropped", () => {
  const plan = planScheduledNotices(
    [notice("n1", [iso(-HOUR), iso(0), iso(HOUR)])],
    NOW
  );
  assert.equal(plan.length, 1, "only the future one survives");
  assert.equal(plan[0].at.toISOString(), iso(HOUR));
});

test("an unparseable date is skipped rather than throwing", () => {
  const plan = planScheduledNotices([notice("n1", ["not-a-date", iso(HOUR)])], NOW);
  assert.equal(plan.length, 1);
});

test("a notice with no schedules contributes nothing", () => {
  assert.deepEqual(planScheduledNotices([notice("n1", [])], NOW), []);
  assert.deepEqual(planScheduledNotices([{ ...notice("n2", []), schedules: undefined }], NOW), []);
});

test("the same reminder listed twice is planned once", () => {
  const when = iso(HOUR);
  const plan = planScheduledNotices([notice("n1", [when, when])], NOW);
  assert.equal(plan.length, 1);
});

test("two notices sharing a date are both kept", () => {
  const when = iso(HOUR);
  const plan = planScheduledNotices([notice("n1", [when]), notice("n2", [when])], NOW);
  assert.equal(plan.length, 2);
  assert.notEqual(plan[0].key, plan[1].key);
});

test("plans come back soonest first", () => {
  const plan = planScheduledNotices(
    [notice("far", [iso(5 * HOUR)]), notice("soon", [iso(HOUR)])],
    NOW
  );
  assert.deepEqual(plan.map((p) => p.noticeId), ["soon", "far"]);
});

test("the cap keeps the soonest reminders, not whichever came last", () => {
  const many = Array.from({ length: MAX_SCHEDULED + 20 }, (_, i) =>
    // Deliberately furthest-first, so a naive slice would keep the wrong ones.
    notice(`n${i}`, [iso((MAX_SCHEDULED + 20 - i) * HOUR)])
  );
  const plan = planScheduledNotices(many, NOW);
  assert.equal(plan.length, MAX_SCHEDULED);
  const times = plan.map((p) => p.at.getTime());
  assert.deepEqual(times, [...times].sort((a, b) => a - b), "still ascending");
  // Offsets run 80h down to 1h, so the kept window is the 60 soonest: 1h..60h.
  assert.equal(times[0], NOW + 1 * HOUR, "soonest of the whole set is kept");
  assert.equal(times.at(-1), NOW + MAX_SCHEDULED * HOUR, "furthest kept is the cap boundary");
});

test("keys are stable across re-planning", () => {
  const input = [notice("n1", [iso(HOUR), iso(2 * HOUR)])];
  const a = planScheduledNotices(input, NOW).map((p) => p.key);
  const b = planScheduledNotices(input, NOW).map((p) => p.key);
  assert.deepEqual(a, b);
});
