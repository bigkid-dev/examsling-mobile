/**
 * Session state for the whole app: who is signed in, and as which role.
 *
 * On the web this lived as a cluster of useState hooks at the top of the
 * 4,400-line App.tsx. Expo Router renders each route as its own component, so
 * that state moves into one context instead. The storage keys are deliberately
 * the SAME as the web build ("parent_token", "parent_active_child",
 * "parent_linked_children") so the two apps read an identical data model and
 * store.ts needs no changes.
 *
 * Parent and teacher identities are mutually exclusive -- signing into one
 * clears the other. That is the existing "one identity per device at a time"
 * rule, the same as switching schools.
 */
import React, { createContext, useCallback, useContext, useMemo, useState } from "react";

import { parentApi, type ChildProfile, type LoginResponse } from "./api";
import { cancelAllScheduledNotices } from "./notifications";
import {
  clearAllParentStorage,
  clearEntityCache,
  getTeacherSession,
  saveTeacherSession,
  type TeacherSession,
} from "./store";

const TOKEN_KEY = "parent_token";
const ACTIVE_CHILD_KEY = "parent_active_child";
const LINKED_CHILDREN_KEY = "parent_linked_children";

function readJson<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}

export type Role = "parent" | "teacher" | null;

type SessionValue = {
  token: string;
  child: ChildProfile | null;
  linkedChildren: ChildProfile[];
  teacherSession: TeacherSession | null;
  role: Role;
  /** Throws with a message already fit to show the user. */
  loginParent: (uid: string, pin: string) => Promise<void>;
  loginTeacher: (email: string, password: string) => Promise<void>;
  signOut: () => void;
  setActiveChild: (c: ChildProfile) => void;
};

const SessionContext = createContext<SessionValue | null>(null);

export function SessionProvider({ children }: { children: React.ReactNode }) {
  // Synchronous lazy initializers, exactly as on the web -- expo-sqlite's
  // localStorage is synchronous, so there is no empty first render to guard.
  const [token, setToken] = useState<string>(() => localStorage.getItem(TOKEN_KEY) || "");
  const [child, setChild] = useState<ChildProfile | null>(() =>
    readJson<ChildProfile | null>(ACTIVE_CHILD_KEY, null)
  );
  const [linkedChildren, setLinkedChildren] = useState<ChildProfile[]>(() =>
    readJson<ChildProfile[]>(LINKED_CHILDREN_KEY, [])
  );
  const [teacherSession, setTeacherSession] = useState<TeacherSession | null>(() =>
    getTeacherSession()
  );

  const loginParent = useCallback(async (uid: string, pin: string) => {
    // A previous student's cached entities must not leak into this account.
    clearEntityCache();
    setTeacherSession(null);

    const res: LoginResponse = await parentApi.login({
      studentUid: uid.trim().toUpperCase(),
      password: pin.trim(),
      deviceName: "Expo Mobile",
    });

    const linked = res.linkedChildren?.length ? res.linkedChildren : [res.student];
    localStorage.setItem(TOKEN_KEY, res.token);
    localStorage.setItem(ACTIVE_CHILD_KEY, JSON.stringify(res.student));
    localStorage.setItem(LINKED_CHILDREN_KEY, JSON.stringify(linked));

    setToken(res.token);
    setChild(res.student);
    setLinkedChildren(linked);
  }, []);

  const loginTeacher = useCallback(async (email: string, password: string) => {
    clearAllParentStorage();
    setToken("");
    setChild(null);
    setLinkedChildren([]);

    const session = await parentApi.teacherLogin({
      email: email.trim(),
      password,
      deviceName: "Expo Mobile",
    });
    setTeacherSession(session);
  }, []);

  const signOut = useCallback(() => {
    // Queued reminders belong to the account that just left; another parent
    // signing in on this phone must not get their notifications.
    void cancelAllScheduledNotices();
    clearAllParentStorage();
    setToken("");
    setChild(null);
    setLinkedChildren([]);
    setTeacherSession(null);
  }, []);

  const setActiveChild = useCallback((c: ChildProfile) => {
    localStorage.setItem(ACTIVE_CHILD_KEY, JSON.stringify(c));
    setChild(c);
  }, []);

  const value = useMemo<SessionValue>(() => {
    const role: Role = teacherSession ? "teacher" : token ? "parent" : null;
    return {
      token,
      child,
      linkedChildren,
      teacherSession,
      role,
      loginParent,
      loginTeacher,
      signOut,
      setActiveChild,
    };
  }, [token, child, linkedChildren, teacherSession, loginParent, loginTeacher, signOut, setActiveChild]);

  return <SessionContext.Provider value={value}>{children}</SessionContext.Provider>;
}

export function useSession(): SessionValue {
  const ctx = useContext(SessionContext);
  if (!ctx) throw new Error("useSession must be used within SessionProvider");
  return ctx;
}

/**
 * Maps a thrown error onto the wording the login screens show. Lifted out of
 * the old handleLogin so both role forms classify failures the same way.
 */
export function loginErrorMessage(
  err: unknown,
  t: (k: any) => string,
  fallback = "Sign in failed."
): string {
  const msg = err instanceof Error ? err.message : "";
  const lower = msg.toLowerCase();
  if (
    lower.includes("failed to fetch") ||
    lower.includes("networkerror") ||
    lower.includes("load failed") ||
    lower.includes("network request failed")
  ) {
    return t("login.network");
  }
  if (lower.includes("invalid student uid") || !msg) return fallback;
  // Server wording (e.g. a lock-out message) is shown as the school sent it.
  return msg;
}
