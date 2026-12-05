// Supabase client for the ExamSling parent/teacher mobile app (Expo).
//
// Ported from parent-app/src/supabase.ts. Two things differ from the web build:
//
//   * Storage. `expo-sqlite/localStorage/install` installs a synchronous,
//     SQLite-backed `globalThis.localStorage`, so this file and store.ts keep
//     using the same synchronous API they used on the web. The import must run
//     before anything reads storage -- see the ordering note below.
//   * Config. Vite's `import.meta.env` does not exist here; Expo inlines
//     `process.env.EXPO_PUBLIC_*` at build time instead.
// Installs a working synchronous localStorage (SQLite on native, the
// browser's own on web, an in-memory shim anywhere else) before store.ts or
// any screen reads it. Must stay the first import in this file.
import "./storage";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { ensureStorageMatchesProject } from "./store";

// Fallbacks for local development only. ExamSling runs one Supabase project
// per school, so a release build that quietly used these would be School B's
// app talking to School A's database: parents could not sign in, and it would
// look like the app was broken rather than misconfigured. See
// docs/SCHOOL_ONBOARDING.md and the same warning in build-parent-apk.yml.
const DEFAULT_SUPABASE_URL = "https://rntsggssubpewxtznlch.supabase.co";
const DEFAULT_SUPABASE_ANON_KEY = "sb_publishable_ZXMjB-OWzJv7aSFSfn8shA_-AL7GUID";

/**
 * EXPO_PUBLIC_* values are inlined at BUILD time, so a missing one cannot be
 * recovered at runtime. In a release build that is a hard stop: failing on
 * first launch is caught in seconds of testing, whereas shipping a build
 * pointed at the wrong school is invisible until parents start reporting that
 * their logins do not work.
 */
function resolveEnv(name: "EXPO_PUBLIC_SUPABASE_URL" | "EXPO_PUBLIC_SUPABASE_ANON_KEY", fallback: string): string {
  const raw = name === "EXPO_PUBLIC_SUPABASE_URL"
    // Must be a static member expression: the bundler substitutes these
    // literally, so process.env[name] would not be replaced.
    ? process.env.EXPO_PUBLIC_SUPABASE_URL
    : process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY;

  if (raw && typeof raw === "string" && raw.trim()) return raw.trim();

  if (!__DEV__) {
    throw new Error(
      `${name} was not set when this build was made.\n\n` +
        "EXPO_PUBLIC_* values are baked in at build time, so this cannot be " +
        "fixed on the device. Set it for the build profile and rebuild:\n" +
        `  eas env:set --name ${name} --value <value> --environment production --visibility plaintext\n` +
        "or add it to the profile's \"env\" block in eas.json."
    );
  }

  console.warn(
    `[examsling] ${name} is not set; falling back to the shared development ` +
      "project. A release build would refuse to start rather than do this."
  );
  return fallback;
}

export function getSupabaseUrl(): string {
  return resolveEnv("EXPO_PUBLIC_SUPABASE_URL", DEFAULT_SUPABASE_URL).replace(/\/+$/, "");
}

export function getSupabaseAnonKey(): string {
  return resolveEnv("EXPO_PUBLIC_SUPABASE_ANON_KEY", DEFAULT_SUPABASE_ANON_KEY);
}

// Runs before anything (screen-level lazy useState initializers included) reads
// the cached login/entities out of storage -- see ensureStorageMatchesProject.
// Keep this module imported early from the root layout so the ordering holds.
ensureStorageMatchesProject(getSupabaseUrl());

export const supabase: SupabaseClient = createClient(
  getSupabaseUrl(),
  getSupabaseAnonKey(),
  {
    auth: {
      persistSession: true,
      autoRefreshToken: true,
      storage: globalThis.localStorage,
      // There is no URL to recover a session from on iOS/Android.
      detectSessionInUrl: false,
    },
  }
);

/**
 * Ensures an active anonymous session exists for the parent device.
 * Per docs/API_CONTRACT.md the Parent role requires an anonymous auth session
 * (is_anonymous = true).
 */
export async function ensureAnonymousSession() {
  const { data: sessionData, error: sessionErr } = await supabase.auth.getSession();
  if (sessionErr) {
    console.warn("Failed to check Supabase session:", sessionErr.message);
  }

  if (!sessionData?.session) {
    const { data, error } = await supabase.auth.signInAnonymously();
    if (error) {
      if (
        error.message?.includes("Anonymous sign-ins are disabled") ||
        (error as any)?.code === "anonymous_provider_disabled"
      ) {
        throw new Error(
          "Cloud authentication notice: Anonymous sign-ins are currently disabled in your Supabase project. To allow parents to connect, enable 'Allow anonymous sign-ins' in your Supabase Dashboard under Authentication -> Providers."
        );
      }
      throw new Error(`Cloud connection failed: ${error.message}`);
    }
    return data.session;
  }

  return sessionData.session;
}
