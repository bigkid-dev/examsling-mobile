// The app's translations. No library and no network: every language ships in
// the bundle, so switching is instant and works offline. Usage:
//
//   const { t, tn, fmt } = useI18n();
//   t("home.attendanceValue", { pct: 92 })
//   tn("results.subjects", 6)          // picks results.subjects_one / _other
//   fmt.shortDate("2026-10-13")        // "13 Oct" (month names per language)
//
// Data from the school (names, subjects, teachers' notes) is shown as written.
// A phrase missing from a language falls back to English.

import React, { createContext, useCallback, useContext, useMemo, useState } from "react";
import en, { type MessageKey, type Messages } from "./en";
import yo from "./yo";
import ha from "./ha";
import ig from "./ig";
import pcm from "./pcm";
import fr from "./fr";

export type { MessageKey };

export const LANGUAGES = [
  { id: "en", label: "English", native: "English" },
  { id: "yo", label: "Yoruba", native: "Èdè Yorùbá" },
  { id: "ha", label: "Hausa", native: "Harshen Hausa" },
  { id: "ig", label: "Igbo", native: "Asụsụ Igbo" },
  { id: "pcm", label: "Pidgin", native: "Naijá" },
  { id: "fr", label: "French", native: "Français" },
] as const;

export type LanguageId = (typeof LANGUAGES)[number]["id"];

const MESSAGES: Record<LanguageId, Partial<Messages>> = { en, yo, ha, ig, pcm, fr };

// ---------------------------------------------------------------- calendar words

type Calendar = {
  monthsShort: string[];
  /** Sunday first, like Date.getDay(). */
  weekdays: string[];
  /** 24-hour clock instead of am/pm. */
  h24?: boolean;
};

const EN_CAL: Calendar = {
  monthsShort: ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sept", "Oct", "Nov", "Dec"],
  weekdays: ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"],
};

const CALENDARS: Record<LanguageId, Calendar> = {
  en: EN_CAL,
  pcm: EN_CAL,
  yo: {
    monthsShort: ["Ṣẹ́rẹ́", "Èrèlè", "Ẹrẹ̀nà", "Ìgbé", "Ẹ̀bibi", "Òkúdu", "Agẹmọ", "Ògún", "Owewe", "Ọ̀wàrà", "Bélú", "Ọ̀pẹ̀"],
    weekdays: ["Àìkú", "Ajé", "Ìṣẹ́gun", "Ọjọ́rú", "Ọjọ́bọ̀", "Ẹtì", "Àbámẹ́ta"],
  },
  ha: {
    monthsShort: ["Jan", "Fab", "Mar", "Afi", "May", "Yun", "Yul", "Agu", "Sat", "Okt", "Nuw", "Dis"],
    weekdays: ["Lahadi", "Litinin", "Talata", "Laraba", "Alhamis", "Jummaʼa", "Asabar"],
  },
  ig: {
    monthsShort: ["Jen", "Feb", "Maa", "Epr", "Mee", "Jun", "Jul", "Ọgọ", "Sep", "Ọkt", "Nov", "Dis"],
    weekdays: ["Ụbọchị Ụka", "Mọnde", "Tiuzdee", "Wenezdee", "Tọọzdee", "Fraịdee", "Satọdee"],
  },
  fr: {
    monthsShort: ["janv.", "févr.", "mars", "avr.", "mai", "juin", "juil.", "août", "sept.", "oct.", "nov.", "déc."],
    weekdays: ["dimanche", "lundi", "mardi", "mercredi", "jeudi", "vendredi", "samedi"],
    h24: true,
  },
};

// ---------------------------------------------------------------- formatting

/** "YYYY-MM-DD..." -> {y, m (1-12), d}; null if it isn't a date. */
function ymd(s: string | null | undefined) {
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(s ?? "");
  return m ? { y: +m[1], m: +m[2], d: +m[3] } : null;
}

type Vars = Record<string, string | number | null | undefined>;

function makeFormatter(lang: LanguageId) {
  const cal = CALENDARS[lang];
  const toYmd = (s: string) => {
    const p = ymd(s);
    if (p) return p;
    const d = new Date(s);
    return Number.isNaN(d.getTime()) ? null : { y: d.getFullYear(), m: d.getMonth() + 1, d: d.getDate() };
  };
  return {
    /** "13 Oct" */
    shortDate(s: string) {
      const p = toYmd(s);
      return p ? `${p.d} ${cal.monthsShort[p.m - 1]}` : s;
    },
    /** "13 Oct 2026" */
    longDate(s: string) {
      const p = toYmd(s);
      return p ? `${p.d} ${cal.monthsShort[p.m - 1]} ${p.y}` : s;
    },
    /** Weekday name for a date. */
    weekday(s: string) {
      const p = toYmd(s);
      return p ? cal.weekdays[new Date(p.y, p.m - 1, p.d).getDay()] : s;
    },
    /** "13/10/2026" — day/month/year, digits only so it reads the same in every language. */
    numericDate(s: string) {
      const p = toYmd(s);
      if (!p) return s;
      return `${String(p.d).padStart(2, "0")}/${String(p.m).padStart(2, "0")}/${p.y}`;
    },
    /** "07:42" / "07:42:10" / ISO -> "7:42 am" (or "07:42" in 24-hour languages). */
    time(s: string | null | undefined) {
      if (!s) return "";
      let h: number, m: number;
      const hm = /^(\d{1,2}):(\d{2})/.exec(s);
      if (hm) {
        h = +hm[1];
        m = +hm[2];
      } else {
        const d = new Date(s);
        if (Number.isNaN(d.getTime())) return s;
        h = d.getHours();
        m = d.getMinutes();
      }
      const mm = String(m).padStart(2, "0");
      if (cal.h24) return `${String(h).padStart(2, "0")}:${mm}`;
      return `${h % 12 || 12}:${mm} ${h < 12 ? "am" : "pm"}`;
    },
  };
}

export type Formatter = ReturnType<typeof makeFormatter>;

// ---------------------------------------------------------------- translate

function fill(template: string, vars?: Vars) {
  if (!vars) return template;
  return template.replace(/\{(\w+)\}/g, (_, k) => (vars[k] == null ? "" : String(vars[k])));
}

function isMessageKey(key: string): key is MessageKey {
  return key in en;
}

export function i18nFor(lang: LanguageId) {
  const dict = MESSAGES[lang];
  const t = (key: MessageKey, vars?: Vars) => fill(dict[key] ?? en[key], vars);
  const tn = (key: string, n: number, vars?: Vars) => {
    const k = `${key}_${n === 1 ? "one" : "other"}`;
    return isMessageKey(k) ? t(k, { n, ...vars }) : String(n);
  };
  return { lang, t, tn, fmt: makeFormatter(lang) };
}

export type I18n = ReturnType<typeof i18nFor>;

// ---------------------------------------------------------------- context

const STORAGE_KEY = "parent_language";

function isLanguageId(v: unknown): v is LanguageId {
  return LANGUAGES.some((l) => l.id === v);
}

function readSaved(): LanguageId {
  try {
    const v = localStorage.getItem(STORAGE_KEY);
    if (isLanguageId(v)) return v;
  } catch {
    // storage unavailable: use English
  }
  return "en";
}

const I18nContext = createContext<(I18n & { setLanguage: (id: LanguageId) => void }) | null>(null);

export function LanguageProvider({ children }: { children: React.ReactNode }) {
  const [lang, setLang] = useState<LanguageId>(readSaved);

  const setLanguage = useCallback((id: LanguageId) => {
    setLang(id);
    try {
      localStorage.setItem(STORAGE_KEY, id);
    } catch {
      // not saved; the choice still applies for this session
    }
  }, []);

  const value = useMemo(() => ({ ...i18nFor(lang), setLanguage }), [lang, setLanguage]);

  return <I18nContext.Provider value={value}>{children}</I18nContext.Provider>;
}

export function useI18n() {
  const ctx = useContext(I18nContext);
  if (!ctx) throw new Error("useI18n must be used within LanguageProvider");
  return ctx;
}
