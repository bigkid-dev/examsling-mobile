/**
 * The delivered-ledger is the piece whose bugs are obnoxious rather than
 * obvious: get it wrong and a parent either gets the same banner on every
 * sync forever, or gets twenty banners the moment they sign in.
 *
 * Run: node --experimental-strip-types --test tests/class-updates.test.mjs
 */
import assert from "node:assert/strict";
import test, { beforeEach } from "node:test";

// store.ts is imported by class-updates.ts and reads localStorage at module
// scope, so a shim has to exist before the import is resolved.
const mem = new Map();
globalThis.localStorage = {
  getItem: (k) => (mem.has(k) ? mem.get(k) : null),
  setItem: (k, v) => mem.set(String(k), String(v)),
  removeItem: (k) => mem.delete(k),
  clear: () => mem.clear(),
  key: (i) => Array.from(mem.keys())[i] ?? null,
  get length() {
    return mem.size;
  },
};

const { takeNewClassUpdates, resetDeliveredLedger } = await import("../src/lib/class-updates.ts");
const { applyEntityChanges, clearEntityCache } = await import("../src/lib/store.ts");

const ts = "2026-12-02T09:00:00.000Z";
const notice = (id, title) => ({
  t: "parent_notice",
  id,
  sch: 1,
  op: "u",
  ts,
  cls: "7",
  d: { ti: title, msg: `${title} body`, ty: "info", sch: [] },
});
const activity = (id, topic) => ({
  t: "activity_summary",
  id,
  sch: 1,
  op: "u",
  ts,
  cls: "7",
  d: { sub: "Basic Science", top: topic, sum: `${topic} summary`, dt: ts },
});

beforeEach(() => {
  mem.clear();
  // store.ts keeps the feed in a module-level `memoryCache` that outlives the
  // storage shim, so clearing storage alone leaks entities between cases.
  clearEntityCache();
  mem.clear();
});

test("the first run records the backlog silently", () => {
  applyEntityChanges([notice("n1", "PTA meeting"), notice("n2", "Midterm break")]);
  // A parent signing in should not be handed banners for months-old notices.
  assert.deepEqual(takeNewClassUpdates("7"), []);
});

test("an update that arrives after the first run is returned once", () => {
  applyEntityChanges([notice("n1", "PTA meeting")]);
  takeNewClassUpdates("7"); // establishes the ledger

  applyEntityChanges([notice("n2", "Sports day")]);
  const fresh = takeNewClassUpdates("7");
  assert.equal(fresh.length, 1);
  assert.equal(fresh[0].title, "Sports day");
  assert.equal(fresh[0].kind, "notice");

  // The crucial one: syncing again must not re-alert it.
  assert.deepEqual(takeNewClassUpdates("7"), []);
});

test("activity posts count as class updates too", () => {
  applyEntityChanges([notice("n1", "seed")]);
  takeNewClassUpdates("7");

  applyEntityChanges([activity("a1", "Photosynthesis")]);
  const fresh = takeNewClassUpdates("7");
  assert.equal(fresh.length, 1);
  assert.equal(fresh[0].kind, "activity");
  assert.equal(fresh[0].title, "Photosynthesis");
});

test("notices are ordered ahead of activity posts", () => {
  applyEntityChanges([notice("seed", "seed")]);
  takeNewClassUpdates("7");

  applyEntityChanges([activity("a1", "Lesson"), notice("n9", "School closed")]);
  const fresh = takeNewClassUpdates("7");
  assert.equal(fresh[0].kind, "notice", "a dated message outranks a lesson summary");
  assert.equal(fresh.at(-1).kind, "activity");
});

test("a burst is capped so banners cannot bury the screen", () => {
  applyEntityChanges([notice("seed", "seed")]);
  takeNewClassUpdates("7");

  applyEntityChanges(Array.from({ length: 12 }, (_, i) => notice(`b${i}`, `Notice ${i}`)));
  assert.equal(takeNewClassUpdates("7").length, 5);
});

test("resetting the ledger re-alerts, and re-establishes first-run silence", () => {
  applyEntityChanges([notice("n1", "PTA meeting")]);
  takeNewClassUpdates("7");
  resetDeliveredLedger();
  // Ledger gone -> treated as a first run again: records, returns nothing.
  assert.deepEqual(takeNewClassUpdates("7"), []);
});

test("a wholly unreadable ledger does not re-alert on every sync", () => {
  applyEntityChanges([notice("n1", "PTA meeting")]);
  mem.set("parent_updates_delivered", "{not json");
  // Corrupt is treated as an empty ledger, so the backlog comes through once...
  const first = takeNewClassUpdates("7");
  assert.equal(first.length, 1);
  // ...and is then recorded, rather than looping forever.
  assert.deepEqual(takeNewClassUpdates("7"), []);
});
