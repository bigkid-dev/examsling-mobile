/**
 * The active child's data, loaded once and shared by every tab.
 *
 * On the web this was loadAllChildData() firing nine parentApi calls into nine
 * useState slots on App.tsx. Expo Router mounts each tab separately, so putting
 * it in a provider is what stops four screens each kicking off their own sync.
 *
 * Every parentApi.* reader below resolves out of the local entity cache that
 * syncFeed() fills, so these are cheap after the first sync and work offline.
 */
import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";

import { parentApi, resolveStudentClass } from "./api";
import { takeNewClassUpdates, type ClassUpdate } from "./class-updates";
import { syncScheduledNotices } from "./notifications";
import { useSession } from "./session";
import { getLastSyncedAt, selectResultsVisible } from "./store";

type Bundle = {
  overview: any | null;
  results: any | null;
  attendance: any | null;
  fees: any | null;
  assignments: any | null;
  syllabus: any | null;
  activities: any | null;
  notes: any | null;
};

const EMPTY: Bundle = {
  overview: null,
  results: null,
  attendance: null,
  fees: null,
  assignments: null,
  syllabus: null,
  activities: null,
  notes: null,
};

type ChildDataValue = Bundle & {
  /** Class updates that landed this session and have not been shown yet. */
  alerts: ClassUpdate[];
  dismissAlert: (id: string) => void;
  pushAlert: (update: ClassUpdate) => void;
  /** True until the first overview read lands -- drives the skeletons. */
  loading: boolean;
  syncing: boolean;
  syncError: boolean;
  lastSyncedAt: string | null;
  /** Pull-to-refresh and the Home sync button both call this. */
  sync: () => Promise<void>;
  /**
   * Whether the school's "Show results in the mobile app" switch is on. Every
   * screen that shows a report card reads this one flag rather than each
   * deciding for itself, so the switch cannot be half-applied.
   */
  resultsVisible: boolean;
};

const ChildDataContext = createContext<ChildDataValue | null>(null);

export function ChildDataProvider({ children }: { children: React.ReactNode }) {
  const { token, child } = useSession();
  const [data, setData] = useState<Bundle>(EMPTY);
  const [syncing, setSyncing] = useState(false);
  const [syncError, setSyncError] = useState(false);
  const [lastSyncedAt, setLast] = useState<string | null>(() => getLastSyncedAt());
  const [alerts, setAlerts] = useState<ClassUpdate[]>([]);

  const dismissAlert = useCallback((id: string) => {
    setAlerts((prev) => prev.filter((a) => a.id !== id));
  }, []);

  /** Entry point for a notification that fired while the app was open. */
  const pushAlert = useCallback((update: ClassUpdate) => {
    setAlerts((prev) =>
      prev.some((a) => a.id === update.id) ? prev : [update, ...prev].slice(0, 5)
    );
  }, []);

  // Guards against a second sync starting while one is in flight, and against
  // a resolved read writing into state after the child has been switched.
  const inFlight = useRef(false);
  const generation = useRef(0);

  const readAll = useCallback(
    async (tok: string, studentId: number, gen: number) => {
      const settle = <K extends keyof Bundle>(key: K, p: Promise<any>) =>
        p
          .then((v) => {
            if (generation.current === gen) setData((d) => ({ ...d, [key]: v }));
          })
          .catch(() => undefined);

      await Promise.all([
        settle("overview", parentApi.overview({ token: tok, studentId, student: child ?? undefined })),
        settle("results", parentApi.results({ token: tok, studentId })),
        settle("attendance", parentApi.attendance({ token: tok, studentId })),
        settle("fees", parentApi.fees({ token: tok, studentId })),
        settle("assignments", parentApi.assignments({ token: tok, studentId })),
        settle("syllabus", parentApi.syllabus({ token: tok, studentId })),
        settle("activities", parentApi.activities({ token: tok, studentId })),
        settle("notes", parentApi.courseNotes({ token: tok, studentId })),
      ]);
    },
    [child]
  );

  /**
   * Turns whatever the cache now holds into banners, minus anything this
   * device has already alerted on. Safe to call repeatedly -- the ledger in
   * class-updates.ts is what makes it idempotent.
   */
  const raiseAlerts = useCallback((studentId: number, gen: number) => {
    if (generation.current !== gen) return; // child switched mid-flight
    const r = resolveStudentClass(studentId);
    const fresh = takeNewClassUpdates(r.classId, r.arm);
    if (fresh.length === 0) return;
    setAlerts((prev) => {
      const showing = new Set(prev.map((a) => a.id));
      return [...fresh.filter((f) => !showing.has(f.id)), ...prev].slice(0, 5);
    });
  }, []);

  /**
   * Hands the phone's alarm service the current set of future reminders.
   * Deliberately not awaited by sync(): asking for permission can block on a
   * system dialog, and the screen should not sit on a spinner for it.
   */
  const rescheduleNotices = useCallback(async (studentId: number, gen: number) => {
    if (generation.current !== gen) return;
    try {
      const r = resolveStudentClass(studentId);
      await syncScheduledNotices(r.classId, r.arm);
    } catch (err) {
      // Notifications are an enhancement; never let them break a sync.
      console.warn("Could not reschedule school notices:", err);
    }
  }, []);

  const sync = useCallback(async () => {
    if (!token || !child || inFlight.current) return;
    inFlight.current = true;
    setSyncing(true);
    setSyncError(false);
    const gen = generation.current;
    try {
      await parentApi.syncFeed();
      setLast(getLastSyncedAt());
      await readAll(token, child.id, gen);
      raiseAlerts(child.id, gen);
      void rescheduleNotices(child.id, gen);
    } catch (err) {
      console.warn("Sync failed:", err);
      setSyncError(true);
      // The cache may still hold a usable earlier sync, so read it anyway --
      // an offline launch should show last week's data, not an empty screen.
      await readAll(token, child.id, gen).catch(() => undefined);
      // Alerts are raised here too: if the app was closed before a banner
      // could show, the update is still un-alerted in the ledger and the
      // parent should see it on the next launch even with no signal.
      raiseAlerts(child.id, gen);
      void rescheduleNotices(child.id, gen);
    } finally {
      inFlight.current = false;
      setSyncing(false);
    }
  }, [token, child, readAll, raiseAlerts, rescheduleNotices]);

  // Re-run whenever the signed-in child changes. Bumping the generation makes
  // any in-flight read from the previous child a no-op when it resolves.
  useEffect(() => {
    generation.current += 1;
    setData(EMPTY);
    setAlerts([]);
    if (token && child) void sync();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [token, child?.id]);

  const value = useMemo<ChildDataValue>(
    () => ({
      ...data,
      alerts,
      dismissAlert,
      pushAlert,
      loading: data.overview === null,
      syncing,
      syncError,
      lastSyncedAt,
      sync,
      // Recomputed off `data` so a sync that flips the switch takes effect on
      // the same render the fresh results arrive on.
      resultsVisible: selectResultsVisible(child?.id),
    }),
    [data, alerts, dismissAlert, pushAlert, syncing, syncError, lastSyncedAt, sync, child]
  );

  return <ChildDataContext.Provider value={value}>{children}</ChildDataContext.Provider>;
}

export function useChildData(): ChildDataValue {
  const ctx = useContext(ChildDataContext);
  if (!ctx) throw new Error("useChildData must be used within ChildDataProvider");
  return ctx;
}
