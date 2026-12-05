/**
 * Guarantees a synchronous `globalThis.localStorage` before any other module
 * touches it. Import this FIRST -- supabase.ts does, and the root layout
 * imports supabase.ts, so the whole tree is covered.
 *
 * Why this exists rather than guarding each call site: store.ts is a verbatim
 * port of the web build's store.ts (33 localStorage calls) and i18n reads it
 * too. Keeping those files byte-identical to parent-app/ is what lets the two
 * apps stay in sync, so the global is made safe instead of the callers.
 *
 * Three environments, three outcomes:
 *   native (iOS/Android) -- expo-sqlite installs a real SQLite-backed store
 *   browser              -- the platform's own localStorage is already there
 *   server render / tests -- neither exists, so the in-memory shim below runs
 *
 * The shim matters: screens read cached login state from synchronous lazy
 * useState initializers, which run during render. A missing global threw
 * mid-render, and React unwinding that was what surfaced as the opaque
 * "Cannot read property 'ErrorBoundary' of undefined" from expo-router.
 */

// No-op on web by design, and excluded from the production web bundle.
import "expo-sqlite/localStorage/install";

/** Minimal spec-shaped Storage, used only where no real one exists. */
function createMemoryStorage(): Storage {
  const map = new Map<string, string>();
  return {
    get length() {
      return map.size;
    },
    key(i: number) {
      return Array.from(map.keys())[i] ?? null;
    },
    getItem(k: string) {
      return map.has(k) ? (map.get(k) as string) : null;
    },
    setItem(k: string, v: string) {
      map.set(String(k), String(v));
    },
    removeItem(k: string) {
      map.delete(k);
    },
    clear() {
      map.clear();
    },
  } as Storage;
}

function hasWorkingLocalStorage(): boolean {
  try {
    const ls = (globalThis as any).localStorage;
    if (!ls || typeof ls.getItem !== "function") return false;
    // Present but throwing is a real case (Safari private mode, blocked
    // site data), so prove it works rather than trusting its presence.
    const probe = "__examsling_probe__";
    ls.setItem(probe, "1");
    ls.removeItem(probe);
    return true;
  } catch {
    return false;
  }
}

if (!hasWorkingLocalStorage()) {
  (globalThis as any).localStorage = createMemoryStorage();
  if (process.env.NODE_ENV !== "production") {
    console.warn(
      "[examsling] No persistent localStorage in this environment; using an " +
        "in-memory store. Login and cached data will not survive a reload."
    );
  }
}

/** True when writes actually persist -- false under the in-memory shim. */
export const storageIsPersistent = hasWorkingLocalStorage();

export const storage: Storage = (globalThis as any).localStorage;
