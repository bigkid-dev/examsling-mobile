
export type EntityType =
  | "student"
  | "class"
  | "assignment"
  | "attendance"
  | "attendance_summary"
  | "result"
  | "report_card"
  | "syllabus"
  | "activity_summary"
  | "fee_status"
  | "announcement"
  | "parent_notice"
  | "course_note"
  | "timetable";

export interface FeedEntity {
  t: EntityType;
  id: string;
  sch?: number;
  op: "u" | "d";
  ts: string;
  cls?: string;
  stu?: string;
  d?: Record<string, any>;
}

const CACHE_KEY = "parent_entities_cache";
const CURSOR_KEY = "parent_sync_cursor";
const LAST_SYNC_KEY = "parent_last_synced_at";
const SCHOOL_INFO_KEY = "parent_school_info";
const THEME_KEY = "parent_theme";
const UPDATES_SEEN_KEY = "parent_updates_seen";

export type ThemePreference = "system" | "light" | "dark";

export function getThemePreference(): ThemePreference {
  try {
    const raw = localStorage.getItem(THEME_KEY);
    if (raw === "light" || raw === "dark" || raw === "system") return raw;
  } catch {
    // ignore
  }
  return "system";
}

/**
 * On web this set [data-theme] on <html> for index.css to read. React Native
 * has no DOM and no cascade, so the preference is published to subscribers
 * instead and ThemeProvider re-renders the tree with the new palette.
 */
type ThemeListener = (pref: ThemePreference) => void;
const themeListeners = new Set<ThemeListener>();

export function subscribeTheme(fn: ThemeListener): () => void {
  themeListeners.add(fn);
  return () => themeListeners.delete(fn);
}

export function applyTheme(pref: ThemePreference): void {
  themeListeners.forEach((fn) => {
    try {
      fn(pref);
    } catch {
      // a bad subscriber must not stop the rest from updating
    }
  });
}

export function setThemePreference(pref: ThemePreference): void {
  try {
    localStorage.setItem(THEME_KEY, pref);
  } catch {
    // ignore
  }
  applyTheme(pref);
}

export interface SchoolInfo {
  name: string;
  address?: string;
  motto?: string;
  logo?: string | null;
}

export function getSavedSchoolInfo(): SchoolInfo {
  try {
    const raw = localStorage.getItem(SCHOOL_INFO_KEY);
    if (raw) return JSON.parse(raw);
  } catch {}
  return {
    name: "Holy Cross School",
    address: "",
    motto: "",
    logo: null,
  };
}

export function saveSchoolInfo(info: Partial<SchoolInfo>): void {
  try {
    const current = getSavedSchoolInfo();
    const updated = { ...current, ...info };
    localStorage.setItem(SCHOOL_INFO_KEY, JSON.stringify(updated));
  } catch {}
}

// Memory cache for snappy queries
let memoryCache: Map<string, FeedEntity> | null = null;

function entityKey(e: { sch?: number; t: string; id: string }): string {
  return `${e.sch ?? 1}:${e.t}:${e.id}`;
}

export function loadEntityCache(): Map<string, FeedEntity> {
  if (memoryCache) return memoryCache;
  try {
    const raw = localStorage.getItem(CACHE_KEY);
    if (raw) {
      const arr = JSON.parse(raw) as FeedEntity[];
      memoryCache = new Map();
      for (const item of arr) {
        memoryCache.set(entityKey(item), item);
      }
      return memoryCache;
    }
  } catch (err) {
    console.warn("Failed to read entity cache:", err);
  }
  memoryCache = new Map();
  return memoryCache;
}

export function saveEntityCache(map: Map<string, FeedEntity>): void {
  memoryCache = map;
  try {
    const arr = Array.from(map.values());
    localStorage.setItem(CACHE_KEY, JSON.stringify(arr));
  } catch (err) {
    console.warn("Failed to persist entity cache to localStorage:", err);
  }
}

export function getSyncCursor(): number {
  const val = localStorage.getItem(CURSOR_KEY);
  return val ? parseInt(val, 10) || 0 : 0;
}

export function setSyncCursor(cursor: number): void {
  localStorage.setItem(CURSOR_KEY, String(cursor));
}

export function getLastSyncedAt(): string | null {
  return localStorage.getItem(LAST_SYNC_KEY);
}

export function setLastSyncedAt(ts: string): void {
  localStorage.setItem(LAST_SYNC_KEY, ts);
}

export function clearEntityCache(): void {
  memoryCache = new Map();
  localStorage.removeItem(CACHE_KEY);
  localStorage.removeItem(CURSOR_KEY);
  localStorage.removeItem(LAST_SYNC_KEY);
  localStorage.removeItem(SCHOOL_INFO_KEY);
  localStorage.removeItem(NOTE_PROGRESS_KEY);
  localStorage.removeItem(NOTE_PROGRESS_PENDING_KEY);
  localStorage.removeItem(UPDATES_SEEN_KEY);
}

// Login identity — separate from the entity cache above, but just as tied to
// one school's Supabase project (the token/child only mean anything against
// the project that issued them).
const TOKEN_KEY = "parent_token";
const ACTIVE_CHILD_KEY = "parent_active_child";
const LINKED_CHILDREN_KEY = "parent_linked_children";
const SYNCED_PROJECT_KEY = "parent_sync_project_url";
const TEACHER_SESSION_KEY = "teacher_session";

export interface TeacherAssignment {
  classId: string;
  className: string;
  subject: string;
}

export interface TeacherSession {
  id: string;
  name: string;
  assignments: TeacherAssignment[];
}

export function getTeacherSession(): TeacherSession | null {
  try {
    const raw = localStorage.getItem(TEACHER_SESSION_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

export function saveTeacherSession(session: TeacherSession): void {
  try {
    localStorage.setItem(TEACHER_SESSION_KEY, JSON.stringify(session));
  } catch {
    // ignore
  }
}

export function clearAllParentStorage(): void {
  clearEntityCache();
  localStorage.removeItem(TOKEN_KEY);
  localStorage.removeItem(ACTIVE_CHILD_KEY);
  localStorage.removeItem(LINKED_CHILDREN_KEY);
  localStorage.removeItem(TEACHER_SESSION_KEY);
}

/**
 * A device can end up with this app pointed at a different school's Supabase
 * project than the one its cached login/entities came from — e.g. a rebuild
 * with a different .env during development, or (in principle) a reinstalled
 * build for a different school on the same device. The cached token, active
 * child and synced entities are meaningless (or worse, belong to a different
 * school's data) against a new project, but nothing about them looks invalid
 * on their own, so the app would otherwise show them as if still logged in.
 * Call this once at startup, before anything reads the cached login state,
 * so a project change forces a clean re-login instead of leaking stale data.
 */
export function ensureStorageMatchesProject(currentProjectUrl: string): void {
  try {
    const savedUrl = localStorage.getItem(SYNCED_PROJECT_KEY);
    if (savedUrl && savedUrl !== currentProjectUrl) {
      clearAllParentStorage();
    }
    localStorage.setItem(SYNCED_PROJECT_KEY, currentProjectUrl);
  } catch {
    // localStorage unavailable — nothing cached to leak either way
  }
}

/**
 * Applies a batch of entity changes returned from Supabase get_feed.
 */
export function applyEntityChanges(changes: FeedEntity[]): void {
  const cache = loadEntityCache();
  for (const item of changes) {
    const key = entityKey(item);
    if (item.op === "d") {
      cache.delete(key);
    } else {
      cache.set(key, item);
      // report_card carries the full letterhead (address, motto); student
      // carries just name/logo but exists from the very first sync — a
      // report card may not exist yet for a new student's first term, so
      // the Home screen's name/crest would otherwise be stuck on the
      // generic fallback until one is published. Either can set it; a
      // report_card arriving later still fills in the fuller letterhead.
      if (item.t === "report_card" && item.d?.sch_name) {
        saveSchoolInfo({
          name: String(item.d.sch_name),
          address: item.d.sch_addr ? String(item.d.sch_addr) : undefined,
          motto: item.d.sch_motto ? String(item.d.sch_motto) : undefined,
          logo: item.d.sch_logo ? String(item.d.sch_logo) : undefined,
        });
      } else if (item.t === "student" && item.d?.sch_name) {
        saveSchoolInfo({
          name: String(item.d.sch_name),
          logo: item.d.sch_logo ? String(item.d.sch_logo) : undefined,
        });
      }
    }
  }
  saveEntityCache(cache);
}

// -------------------------------------------------------------
// SELECTORS FOR APP SCREENS (TENANT & USER SCOPED)
// -------------------------------------------------------------

export function selectAllEntitiesOfType(type: EntityType): FeedEntity[] {
  const cache = loadEntityCache();
  const res: FeedEntity[] = [];
  for (const item of cache.values()) {
    if (item.t === type && item.op !== "d") {
      res.push(item);
    }
  }
  return res;
}

export function selectStudent(studentId: string | number) {
  const strId = String(studentId);
  const students = selectAllEntitiesOfType("student");
  return students.find((s) => s.id === strId || s.stu === strId);
}

/**
 * Whether the school currently lets results show in this app.
 *
 * Carried on the student entity as `res_on` (see the desktop's
 * "Show results in the mobile app" switch). Absent means yes: an older
 * desktop that has never sent the flag must not blank out results on a phone
 * already in a parent's hands. The report cards themselves stay cached, so
 * switching back on restores everything without another publish.
 */
export function selectResultsVisible(studentId?: string | number): boolean {
  if (studentId == null) return true;
  const student = selectStudent(studentId);
  const flag = student?.d?.res_on;
  if (flag === undefined || flag === null) return true;
  return !(flag === 0 || flag === "0" || flag === false);
}

export function selectClass(classId?: string) {
  if (!classId) return null;
  const classes = selectAllEntitiesOfType("class");
  return classes.find((c) => c.id === String(classId));
}

export function selectOverviewForStudent(
  studentId: string | number,
  fallbackStudent?: { firstName: string; lastName: string; className: string; studentUid: string; arm?: string | null; schoolName?: string; examNumber?: string | null }
) {
  const strId = String(studentId);
  const studentEntity = selectStudent(strId);
  const classEntity = selectClass(studentEntity?.cls);
  const att = selectAttendanceForStudent(strId);
  const fees = selectFeeStatusForStudent(strId);
  const assignments = selectAssignments(studentEntity?.cls, studentEntity?.d?.arm);
  const activities = selectActivities(studentEntity?.cls);

  const fullName = studentEntity?.d?.name || `${fallbackStudent?.lastName || ""} ${fallbackStudent?.firstName || ""}`.trim() || "Student";
  const nameParts = fullName.split(" ");
  const lastName = nameParts[0] || "";
  const firstName = nameParts.slice(1).join(" ") || nameParts[0] || "Student";

  const savedSchool = getSavedSchoolInfo();
  const schoolName = fallbackStudent?.schoolName || savedSchool.name;

  return {
    student: {
      id: Number(studentId) || 0,
      firstName,
      lastName,
      studentUid: studentEntity?.d?.uid || fallbackStudent?.studentUid || "EXS-STD",
      examNumber: studentEntity?.d?.ex_no || fallbackStudent?.examNumber || null,
      className: classEntity?.d?.n || fallbackStudent?.className || "Class",
      arm: studentEntity?.d?.arm || fallbackStudent?.arm || null,
      schoolName,
    },
    school: {
      name: schoolName,
      address: savedSchool.address,
      motto: savedSchool.motto,
    },
    attendance: {
      totalDays: att.totalDays,
      presentDays: att.presentCount,
      lateDays: att.lateCount,
      absentDays: att.absentCount,
      attendanceRate: att.attendanceRate,
      todayArrival: att.todayArrival,
      todayDeparture: att.todayDeparture,
      isInSchool: att.isInSchool,
      lastAttendanceDate: att.lastAttendanceDate,
    },
    fees: {
      status: fees.status,
      isCleared: fees.isCleared,
      note: fees.note,
    },
    activeAssignmentsCount: assignments.length,
    recentActivitiesCount: activities.length,
  };
}

export function selectAttendanceForStudent(studentId: string | number) {
  const strId = String(studentId);
  const items = selectAllEntitiesOfType("attendance");
  const filtered = items.filter((a) => a.stu === strId || a.id.startsWith(`${strId}:`));

  // Sort descending by date
  filtered.sort((a, b) => {
    const dtA = a.d?.dt || "";
    const dtB = b.d?.dt || "";
    return dtB.localeCompare(dtA);
  });

  let presentCount = 0;
  let lateCount = 0;
  let absentCount = 0;

  filtered.forEach((item) => {
    const status = item.d?.s;
    if (status === "present") presentCount++;
    else if (status === "late") lateCount++;
    else if (status === "absent") absentCount++;
  });

  let total = presentCount + lateCount + absentCount;
  let attendanceRate = total > 0 ? Math.round(((presentCount + lateCount) / total) * 100) : null;

  // The school's own Attendance Summary (Term School Days override included)
  // is the authoritative number — it's what the admin and the report card
  // both show. Prefer it over the figure just derived from raw day-by-day
  // rows above, which uses a different, simpler formula and can disagree
  // with it (e.g. once "Term School Days" is set, or a day was only partly
  // marked across the class).
  const summaryItems = selectAllEntitiesOfType("attendance_summary");
  const summary = summaryItems.find((s) => s.stu === strId || s.id === strId);
  if (summary?.d) {
    const summaryTotal = Number(summary.d.td ?? 0);
    if (summaryTotal > 0) {
      total = summaryTotal;
      presentCount = Number(summary.d.pd ?? 0);
      lateCount = Number(summary.d.ld ?? 0);
      absentCount = Math.max(0, total - presentCount);
      attendanceRate = Number(summary.d.rate ?? 0);
    }
  }

  // Today log
  const todayIso = new Date().toISOString().split("T")[0];
  const todayRecord = filtered.find((item) => item.d?.dt === todayIso);

  const logs = filtered.slice(0, 30).map((item, idx) => {
    const isLate = item.d?.s === "late";
    const eventType = item.d?.out ? "departure" : "arrival";
    const timeStr = item.d?.in || item.d?.out || "";
    const dateStr = item.d?.dt === todayIso ? "Today" : item.d?.dt || "";

    return {
      id: idx + 1,
      eventType: eventType as "arrival" | "departure",
      timestamp: item.ts,
      timeStr,
      dateStr,
      // Raw values so the screen can format them in the parent's language
      date: (item.d?.dt as string | undefined) || null,
      isToday: item.d?.dt === todayIso,
      inTime: (item.d?.in as string | undefined) || null,
      outTime: (item.d?.out as string | undefined) || null,
      isLate,
      status: item.d?.s || "present",
    };
  });

  return {
    hasAttendance: total > 0,
    attendanceRate,
    presentCount,
    lateCount,
    absentCount,
    totalDays: total,
    todayArrival: todayRecord?.d?.in || null,
    todayDeparture: todayRecord?.d?.out || null,
    isInSchool: Boolean(todayRecord?.d?.in && !todayRecord?.d?.out),
    // The most recent date this student has any attendance record for —
    // today if they were marked today, otherwise whenever they last were.
    lastAttendanceDate: (filtered[0]?.d?.dt as string | undefined) || null,
    logs,
  };
}

export function selectFeeStatusForStudent(studentId: string | number) {
  const strId = String(studentId);
  const items = selectAllEntitiesOfType("fee_status");
  const feeEntity = items.find((f) => f.stu === strId || f.id === strId);

  const status = feeEntity?.d?.s || "cleared";
  const note = feeEntity?.d?.x || "";
  // A student the school has not billed is not the same as one who has paid.
  // Both used to arrive as "cleared", so unbilled students were shown as Paid.
  const feeCount = Number(feeEntity?.d?.n ?? 0);
  const hasFees = feeCount > 0;
  const isCleared = hasFees && status === "cleared";

  const bankName = feeEntity?.d?.bn ? String(feeEntity.d.bn) : null;
  const accountName = feeEntity?.d?.an ? String(feeEntity.d.an) : null;
  const accountNumber = feeEntity?.d?.ac ? String(feeEntity.d.ac) : null;

  return {
    hasStatus: Boolean(feeEntity),
    hasFees,
    status,
    isCleared,
    note,
    totalAmount: hasFees ? Number(feeEntity?.d?.amt ?? 0) : null,
    amountPaid: hasFees ? Number(feeEntity?.d?.pd ?? 0) : null,
    balance: hasFees ? Number(feeEntity?.d?.bal ?? 0) : null,
    hasPaymentAccount: Boolean(bankName || accountNumber),
    bankName,
    accountName,
    accountNumber,
  };
}

export function selectAssignments(classId?: string, arm?: string) {
  const items = selectAllEntitiesOfType("assignment");
  const filtered = items.filter((a) => {
    if (!classId) return true;
    if (!a.cls) return true;
    if (a.cls === classId) return true;
    if (arm && a.cls === `${classId}.${arm}`) return true;
    return false;
  });

  return filtered.map((item, idx) => ({
    id: idx + 1,
    subject: item.d?.sub || "Subject",
    title: item.d?.ti || "Class Assignment",
    description: item.d?.ins || "",
    dueDate: item.d?.due ? new Date(item.d.due).toISOString() : null,
    status: "due",
  }));
}

export function selectSyllabuses(classId?: string) {
  const items = selectAllEntitiesOfType("syllabus");
  const filtered = items.filter((s) => !classId || !s.cls || s.cls === classId);

  return filtered.map((item, idx) => {
    const rawTopics: any[] = Array.isArray(item.d?.tp) ? item.d.tp : [];
    const topics = rawTopics.map((t, tIdx) => ({
      weekNumber: t.w || tIdx + 1,
      topic: t.t || "Topic Overview",
      status: t.s || "pending",
    }));

    const completedCount = topics.filter((t) => t.status === "completed").length;
    const progressPct = topics.length > 0 ? Math.round((completedCount / topics.length) * 100) : 0;

    return {
      syllabus: {
        id: idx + 1,
        subject: item.d?.sub || "Subject",
        term: item.d?.term || "Current Term",
        totalWeeks: topics.length,
        progressPct,
        completedCount,
        totalTopics: topics.length,
      },
      topics,
    };
  });
}

// ---------------------------------------------------------------------------
// COURSE NOTES — Course Studio lesson notes, read at home, with inline
// quizzes that give instant feedback (confirmed design choice: the correct
// answer ships with the note, unlike every other quiz surface in the app).
// Reading/quiz progress is tracked locally first (so a student can read with
// no signal) and reported to the school next time the app can reach it.
// ---------------------------------------------------------------------------

export type NoteBlock =
  | { type: "note"; html: string }
  | { type: "quiz"; questions: { text: string; options: string[]; correctAnswer: number }[] };

export interface CourseNote {
  id: number;
  subject: string;
  title: string;
  blocks: NoteBlock[];
}

export function selectCourseNotes(classId?: string, arm?: string): CourseNote[] {
  const items = selectAllEntitiesOfType("course_note");
  const filtered = items.filter((n) => {
    if (!classId) return true;
    if (!n.cls) return true;
    if (n.cls === classId) return true;
    if (arm && n.cls === `${classId}.${arm}`) return true;
    return false;
  });

  return filtered
    .map((item) => ({
      id: Number(item.id),
      subject: (item.d?.sub as string) || "Subject",
      title: (item.d?.ti as string) || "Lesson note",
      blocks: (Array.isArray(item.d?.blk) ? item.d.blk : []) as NoteBlock[],
    }))
    .filter((n) => n.blocks.length > 0);
}

// --------------------------------- local progress (per student, per note) --

export interface QuizResultEntry {
  block: number;
  question: number;
  selected: number;
  correct: boolean;
}

export interface NoteProgressState {
  sectionIndex: number;
  totalSections: number;
  quizResults: QuizResultEntry[];
  completed: boolean;
}

const NOTE_PROGRESS_KEY = "parent_note_progress";
const NOTE_PROGRESS_PENDING_KEY = "parent_note_progress_pending";

function progressKey(studentId: string | number, materialId: string | number): string {
  return `${studentId}:${materialId}`;
}

function loadProgressMap(): Record<string, NoteProgressState> {
  try {
    const raw = localStorage.getItem(NOTE_PROGRESS_KEY);
    return raw ? JSON.parse(raw) : {};
  } catch {
    return {};
  }
}

function saveProgressMap(map: Record<string, NoteProgressState>): void {
  try {
    localStorage.setItem(NOTE_PROGRESS_KEY, JSON.stringify(map));
  } catch {
    // ignore
  }
}

export function getLocalNoteProgress(studentId: string | number, materialId: string | number): NoteProgressState {
  const map = loadProgressMap();
  return (
    map[progressKey(studentId, materialId)] || {
      sectionIndex: 0,
      totalSections: 0,
      quizResults: [],
      completed: false,
    }
  );
}

/** Furthest point reached only ever moves forward — re-reading cannot undo it, matching the school's own rule. */
export function saveLocalNoteProgress(
  studentId: string | number,
  materialId: string | number,
  next: NoteProgressState,
): void {
  const map = loadProgressMap();
  const key = progressKey(studentId, materialId);
  const current = map[key];
  map[key] = {
    sectionIndex: Math.max(current?.sectionIndex ?? 0, next.sectionIndex),
    totalSections: next.totalSections,
    quizResults: next.quizResults,
    completed: Boolean(current?.completed) || next.completed,
  };
  saveProgressMap(map);
  enqueuePendingProgressReport(studentId, materialId, map[key]);
}

// --------------------------------- outgoing reports (flushed on next sync) --

interface PendingReport extends NoteProgressState {
  studentId: string;
  materialId: string;
}

function loadPendingReports(): PendingReport[] {
  try {
    const raw = localStorage.getItem(NOTE_PROGRESS_PENDING_KEY);
    return raw ? JSON.parse(raw) : [];
  } catch {
    return [];
  }
}

function savePendingReports(items: PendingReport[]): void {
  try {
    localStorage.setItem(NOTE_PROGRESS_PENDING_KEY, JSON.stringify(items));
  } catch {
    // ignore
  }
}

function enqueuePendingProgressReport(
  studentId: string | number,
  materialId: string | number,
  state: NoteProgressState,
): void {
  const items = loadPendingReports();
  const sId = String(studentId);
  const mId = String(materialId);
  const idx = items.findIndex((i) => i.studentId === sId && i.materialId === mId);
  const entry: PendingReport = { studentId: sId, materialId: mId, ...state };
  if (idx >= 0) items[idx] = entry;
  else items.push(entry);
  savePendingReports(items);
}

export function getPendingProgressReports(): PendingReport[] {
  return loadPendingReports();
}

/** Called once the reports above have been accepted by the school. */
export function clearPendingProgressReports(sent: PendingReport[]): void {
  if (sent.length === 0) return;
  const remaining = loadPendingReports().filter(
    (item) =>
      !sent.some((s) => s.studentId === item.studentId && s.materialId === item.materialId),
  );
  savePendingReports(remaining);
}

export interface ParentNotice {
  id: string;
  title: string;
  message: string;
  type: string;
  /** ISO date-times the school wants the parent reminded on. */
  schedules: string[];
  /** When the notice reached this device's feed — used to order messages. */
  receivedAt: string;
}

/**
 * School notices for this child. A notice with no class scope is for the whole
 * school; one scoped to a class may also name an arm.
 */
export function selectNotices(classId?: string, arm?: string): ParentNotice[] {
  return selectAllEntitiesOfType("parent_notice")
    .filter((n) => {
      if (!n.cls) return true;
      if (!classId) return true;
      if (n.cls === classId) return true;
      return Boolean(arm) && n.cls === `${classId}.${arm}`;
    })
    .map((n) => ({
      id: n.id,
      title: (n.d?.ti as string) || "School notice",
      message: (n.d?.msg as string) || "",
      type: (n.d?.ty as string) || "info",
      schedules: Array.isArray(n.d?.sch) ? (n.d!.sch as string[]) : [],
      receivedAt: n.ts,
    }));
}

/**
 * Notices whose scheduled moment is still ahead, soonest first — the same
 * rows the phone schedules notifications from, surfaced in the app so a
 * parent who dismissed (or never received) the alert can still see what is
 * coming. A notice carrying several dates contributes its next one only.
 */
export function selectUpcomingNotices(
  classId?: string,
  arm?: string,
): { id: string; title: string; message: string; type: string; at: string }[] {
  const now = Date.now();
  const out: { id: string; title: string; message: string; type: string; at: string }[] = [];

  for (const n of selectNotices(classId, arm)) {
    const next = n.schedules
      .map((s) => ({ s, t: new Date(s).getTime() }))
      .filter((x) => !Number.isNaN(x.t) && x.t > now)
      .sort((a, b) => a.t - b.t)[0];
    if (!next) continue;
    out.push({ id: n.id, title: n.title, message: n.message, type: n.type, at: next.s });
  }

  return out.sort((a, b) => new Date(a.at).getTime() - new Date(b.at).getTime());
}

/**
 * Notices that are not waiting on a future date: either the school set no
 * reminder at all, or every date it set has passed. These are the pushed
 * messages, newest first. selectUpcomingNotices covers the rest, so the two
 * together account for every notice the badge counts — without this the
 * Class updates screen silently dropped the plain ones.
 */
export function selectNoticeMessages(
  classId?: string,
  arm?: string,
): { id: string; title: string; message: string; type: string; at: string }[] {
  const now = Date.now();
  return selectNotices(classId, arm)
    .filter(
      (n) =>
        !n.schedules.some((s) => {
          const t = new Date(s).getTime();
          return !Number.isNaN(t) && t > now;
        }),
    )
    .map((n) => ({
      id: n.id,
      title: n.title,
      message: n.message,
      type: n.type,
      at: n.receivedAt,
    }))
    .sort((a, b) => new Date(b.at).getTime() - new Date(a.at).getTime());
}

export function selectActivities(classId?: string) {
  const actItems = selectAllEntitiesOfType("activity_summary");
  const annItems = selectAllEntitiesOfType("announcement");

  const combined = [
    ...actItems
      .filter((a) => !classId || !a.cls || a.cls === classId)
      .map((a) => ({
        id: `act-${a.sch ?? 1}-${a.id}`,
        subject: a.d?.sub || "Class Activity",
        topic: a.d?.top || "Daily Activity",
        summary: a.d?.sum || "",
        date: a.d?.dt || a.ts,
        fileUrl: (a.d?.url as string) || null,
        fileExpiresAt: (a.d?.exp as string) || null,
      })),
    ...annItems.map((an) => ({
      id: `ann-${an.sch ?? 1}-${an.id}`,
      subject: "Whole School",
      topic: an.d?.ti || "School Announcement",
      summary: an.d?.b || "",
      date: an.d?.dt || an.ts,
      fileUrl: null,
      fileExpiresAt: null,
    })),
  ];

  return combined;
}

/**
 * Everything the Class updates screen shows, as stable ids: the school's
 * pushed notices plus the class activity/announcement feed. One list, because
 * the Home badge counts one number for the one screen a parent opens.
 */
export function selectClassUpdateIds(classId?: string, arm?: string): string[] {
  const ids = selectNotices(classId, arm).map((n) => `notice-${n.id}`);
  for (const a of selectActivities(classId)) ids.push(a.id);
  return ids;
}

function readSeenUpdates(): Set<string> {
  try {
    const raw = localStorage.getItem(UPDATES_SEEN_KEY);
    const arr = raw ? (JSON.parse(raw) as unknown) : [];
    return new Set(Array.isArray(arr) ? arr.map(String) : []);
  } catch {
    return new Set();
  }
}

/**
 * How many class updates this parent has not opened yet — the number the Home
 * badge shows. Unseen rather than total: a badge that never clears stops
 * meaning "something dropped".
 */
export function countUnreadClassUpdates(classId?: string, arm?: string): number {
  const seen = readSeenUpdates();
  return selectClassUpdateIds(classId, arm).filter((id) => !seen.has(id)).length;
}

/**
 * Called when the parent opens Class updates. Ids already in the ledger are
 * kept rather than pruned to what this child can see — a parent with two
 * children would otherwise be re-alerted about the other child's feed every
 * time they switched. The cap is what bounds the ledger instead; 500 ids is
 * far more than a school publishes in a year, and the oldest fall off first.
 */
export function markClassUpdatesSeen(classId?: string, arm?: string): void {
  const merged = [...readSeenUpdates(), ...selectClassUpdateIds(classId, arm)];
  try {
    localStorage.setItem(
      UPDATES_SEEN_KEY,
      JSON.stringify(Array.from(new Set(merged)).slice(-500)),
    );
  } catch {
    // Storage full or unavailable — the badge simply stays up.
  }
}

export function selectResults(studentId: string | number) {
  const strId = String(studentId);
  const reports = selectAllEntitiesOfType("report_card").filter(
    (r) => r.stu === strId || r.id.endsWith(`:${strId}`)
  );
  const examResults = selectAllEntitiesOfType("result").filter((r) => r.stu === strId);

  const feeStatus = selectFeeStatusForStudent(studentId);
  const latestReport = reports[0];

  let subjects: { name: string; total: number; grade: string; position: string | null }[] = [];

  if (Array.isArray(latestReport?.d?.subj) && latestReport.d.subj.length > 0) {
    subjects = latestReport.d.subj.map((s: any) => ({
      name: s.sub || s.name || "Subject",
      total: Number(s.sc ?? s.total ?? 0),
      grade: s.gr || "",
      position: s.pos ? String(s.pos) : null,
    }));
  } else if (examResults.length > 0) {
    subjects = examResults.map((er) => ({
      name: er.d?.sub || er.d?.ex || "Subject",
      total: er.d?.pct ?? Math.round(((er.d?.sc || 0) / (er.d?.mx || 100)) * 100),
      grade: er.d?.gr || "",
      position: null,
    }));
  }

  const hasResults = subjects.length > 0 || reports.length > 0;
  // A CA slip has no term average — averaging raw CA marks here would read as
  // a catastrophic percentage ("5%") when 85 marks simply aren't available yet.
  const latestStage: string =
    latestReport?.d?.stg === "ca1" || latestReport?.d?.stg === "ca2"
      ? String(latestReport.d.stg)
      : "full";
  const isPartial = latestStage !== "full";
  const avgPct = latestReport?.d?.avg != null
    ? Number(latestReport.d.avg)
    : isPartial
      ? null
      : subjects.length > 0
        ? Math.round(subjects.reduce((sum, s) => sum + s.total, 0) / subjects.length)
        : null;

  // Individual exam entries (CA tests, unit tests, etc.) as the school
  // finalizes them — distinct from the term-end report card above, and
  // the only source for a "recent activity" view since no report card
  // has necessarily been published yet.
  const recent = [...examResults]
    .sort((a, b) => new Date(b.ts).getTime() - new Date(a.ts).getTime())
    .slice(0, 12)
    .map((er) => ({
      id: er.id,
      examTitle: er.d?.ex || "Assessment",
      subject: er.d?.sub || "Subject",
      score: er.d?.sc ?? null,
      maxScore: er.d?.mx ?? null,
      percentage: er.d?.pct ?? null,
      grade: er.d?.gr || "",
      date: er.ts,
    }));

  return {
    hasResults,
    recent,
    card: hasResults
      ? {
          term: {
            id: 1,
            term: latestReport?.d?.term || "Terminal Exam",
            academicYear: latestReport?.d?.yr || "Current Session",
            stage: latestStage,
          },
          summary: {
            averagePct: avgPct,
            positionInClass: latestReport?.d?.pos ? String(latestReport.d.pos) : null,
            totalInClass: latestReport?.d?.of ? Number(latestReport.d.of) : null,
            grade: latestReport?.d?.gr || null,
            teacherRemark: latestReport?.d?.t_rem || latestReport?.d?.rem || null,
          },
          subjects,
        }
      : null,
    historyTerms: reports.slice(1).map((r, idx) => ({
      id: idx + 2,
      term: r.d?.term || `Term ${idx + 2}`,
      academicYear: r.d?.yr || "Session",
      averagePct: r.d?.avg != null ? Number(r.d.avg) : null,
    })),
  };
}

export interface TimetableSlot {
  slotIndex: number;
  start: string;
  end: string;
  /** "break1" / "break2" when this slot is a break rather than a lesson. */
  breakKind: string | null;
  periodNumber: number | null;
  subject: string | null;
  teacher: string | null;
  room: string | null;
}

export interface ClassTimetable {
  hasTimetable: boolean;
  name: string;
  type: string;
  academicYear: string | null;
  term: string | null;
  days: { day: string; slots: TimetableSlot[] }[];
}

/**
 * The timetable the school published for this student's class. Entities are
 * keyed "<timetableId>:<classId>" and scoped by cls, so a parent only ever
 * holds their own child's week.
 */
export function selectTimetable(studentId: string | number): ClassTimetable {
  const empty: ClassTimetable = {
    hasTimetable: false,
    name: "",
    type: "lesson",
    academicYear: null,
    term: null,
    days: [],
  };

  // Student entities carry cls as "<classId>" or "<classId>.<arm>"; the
  // timetable is per class, so the arm is irrelevant here.
  const studentEntity = selectStudent(studentId);
  const classId = studentEntity?.cls ? String(studentEntity.cls).split(".")[0] : "";
  if (!classId) return empty;

  const items = selectAllEntitiesOfType("timetable").filter((e) => {
    const entityClass = e.cls ? String(e.cls).split(".")[0] : "";
    return entityClass === classId || e.id.endsWith(`:${classId}`);
  });
  if (items.length === 0) return empty;

  // Newest wins when a school has published more than one.
  items.sort((a, b) => new Date(b.ts).getTime() - new Date(a.ts).getTime());
  const d = items[0].d || {};
  const rows = Array.isArray(d.rows) ? d.rows : [];

  const days = rows.map((r: any) => ({
    day: String(r.d || ""),
    slots: (Array.isArray(r.sl) ? r.sl : []).map((sl: any) => ({
      slotIndex: Number(sl.i ?? 0),
      start: String(sl.st || ""),
      end: String(sl.et || ""),
      breakKind: sl.br ? String(sl.br) : null,
      periodNumber: sl.p != null ? Number(sl.p) : null,
      subject: sl.sub ? String(sl.sub) : null,
      teacher: sl.tr ? String(sl.tr) : null,
      room: sl.rm ? String(sl.rm) : null,
    })),
  }));

  return {
    hasTimetable: days.length > 0,
    name: String(d.n || ""),
    type: String(d.ty || "lesson"),
    academicYear: d.yr ? String(d.yr) : null,
    term: d.term ? String(d.term) : null,
    days,
  };
}

export interface OfficialReportSubject {
  subject: string;
  scores: Record<string | number, number | string>;
  total: number;
  /** Marks available for the columns in this release (CA 1 slip = 15, not 100). */
  max: number | null;
  percentage: number;
  position: string | null;
  grade: string;
}

export type ReportStage = "ca1" | "ca2" | "full";

export interface OfficialReportCard {
  hasReport: boolean;
  /** Which assessments the school has released. Partial stages are CA slips. */
  stage: ReportStage;

  header: {
    schoolName: string;
    address: string;
    motto: string;
    logo?: string | null;
    term: string;
    academicYear: string;
    title: string;
  };
  student: {
    name: string;
    examNumber: string;
    className: string;
    arm?: string | null;
    overallPosition: string | null;
    classSize: number | null;
    termTotal: number | null;
    termMax: number | null;
    termPercentage: number | null;
    grade: string | null;
    daysPresent: number | null;
    daysOpened: number | null;
    nextTermBegins: string | null;
  };
  columns: { id: number | string; name: string; maxMark: number }[];
  subjects: OfficialReportSubject[];
  affective: { trait: string; rating: number }[];
  psychomotor: { skill: string; rating: number }[];
  remarks: {
    teacher: string | null;
    principal: string | null;
  };
  availableTerms: { termId: string; termName: string; academicYear: string }[];
}

export function selectOfficialReportCard(
  studentId: string | number,
  termId?: number | string
): OfficialReportCard {
  const strId = String(studentId);
  const reports = selectAllEntitiesOfType("report_card").filter(
    (r) => r.stu === strId || r.id.endsWith(`:${strId}`)
  );
  reports.sort((a, b) => {
    const yrA = String(a.d?.yr || "");
    const yrB = String(b.d?.yr || "");
    if (yrB !== yrA) return yrB.localeCompare(yrA);
    const termA = String(a.d?.term || "");
    const termB = String(b.d?.term || "");
    return termB.localeCompare(termA);
  });
  const studentEntity = selectStudent(strId);
  const classEntity = selectClass(studentEntity?.cls);
  const feeStatus = selectFeeStatusForStudent(studentId);
  const savedSchool = getSavedSchoolInfo();

  let targetReport = reports[0];
  if (termId) {
    targetReport =
      reports.find((r) => r.id.startsWith(`${termId}:`) || r.id === String(termId)) || targetReport;
  }

  const hasReport = Boolean(targetReport && targetReport.d);
  const d = targetReport?.d || {};
  // Cards published before staged release carry no "stg" — those are full reports.
  const stage: ReportStage =
    d.stg === "ca1" || d.stg === "ca2" ? d.stg : "full";

  const schoolName = d.sch_name || savedSchool.name || "Holy Cross School";
  // No invented placeholders: the printed card only shows these when the
  // school actually set them.
  const schoolAddress = d.sch_addr || savedSchool.address || "";
  const schoolMotto = d.sch_motto || savedSchool.motto || "";
  const schoolLogo = d.sch_logo || savedSchool.logo || null;

  const academicYear = d.yr || "Current Session";
  const termName = d.term || "Terminal Report";

  const fullName = studentEntity?.d?.name || "Student";
  const examNumber = d.ex_no || studentEntity?.d?.ex_no || studentEntity?.d?.uid || "";
  // Older cards synced before the desktop fix carry "JSS 1 null" — scrub it.
  const className = String(d.cls_name || classEntity?.d?.n || "Class")
    .replace(/\s+(null|undefined)$/i, "")
    .trim();
  const rawArm = d.arm || studentEntity?.d?.arm || "";
  const arm = rawArm && !/^(null|undefined)$/i.test(String(rawArm)) ? String(rawArm) : "";

  const overallPosition = d.pos ? String(d.pos) : null;
  const classSize = d.of != null ? Number(d.of) : null;

  const columns = Array.isArray(d.cols) && d.cols.length > 0 ? d.cols : [];

  let subjects: OfficialReportSubject[] = [];
  if (Array.isArray(d.subj) && d.subj.length > 0) {
    subjects = d.subj.map((s: any, idx: number) => {
      const tot = Number(s.sc ?? s.total ?? 0);
      const pct = Number(s.pct ?? tot);
      const pos = s.pos ? String(s.pos) : null;
      const gr = s.gr || "";

      let scObj: Record<string | number, number | string> = {};
      if (s.scores && typeof s.scores === "object") {
        scObj = s.scores;
      }

      return {
        subject: s.sub || s.name || `Subject ${idx + 1}`,
        scores: scObj,
        total: tot,
        max: s.max != null ? Number(s.max) : null,
        percentage: pct,
        position: pos,
        grade: gr,
      };
    });
  }

  const termTotal = d.tot != null ? Number(d.tot) : subjects.length > 0 ? subjects.reduce((sum, s) => sum + s.total, 0) : null;
  const termMax = d.max != null ? Number(d.max) : subjects.length > 0 ? subjects.length * 100 : null;
  // On a CA slip the school deliberately withheld the average; deriving one
  // from partial totals would read as a term percentage that doesn't exist yet.
  const termPercentage =
    d.avg != null
      ? Number(d.avg)
      : stage !== "full"
        ? null
        : termTotal != null && termMax != null && termMax > 0
          ? Math.round((termTotal / termMax) * 100)
          : null;
  const grade = d.gr || null;

  const rawAff = d.aff && typeof d.aff === "object" ? d.aff : {};
  const affective = Object.entries(rawAff).map(([trait, rating]) => ({
    trait,
    rating: Number(rating) || 0,
  }));

  const rawPsy = d.psy && typeof d.psy === "object" ? d.psy : {};
  const psychomotor = Object.entries(rawPsy).map(([skill, rating]) => ({
    skill,
    rating: Number(rating) || 0,
  }));

  const teacherRemark = d.t_rem || d.rem || null;
  const principalRemark = d.p_rem || null;

  return {
    hasReport,
    stage,
    header: {
      schoolName,
      address: schoolAddress,
      motto: schoolMotto,
      logo: schoolLogo,
      term: termName,
      academicYear,
      title:
        stage === "ca1"
          ? "Continuous Assessment 1"
          : stage === "ca2"
            ? "Continuous Assessment 1 & 2"
            : "Terminal Report Card",
    },
    student: {
      name: fullName,
      examNumber,
      className: arm ? `${className} ${arm}` : className,
      arm: arm || null,
      overallPosition,
      classSize,
      termTotal,
      termMax,
      termPercentage,
      grade,
      daysPresent: d.days_p != null ? Number(d.days_p) : null,
      daysOpened: d.days_o != null ? Number(d.days_o) : null,
      nextTermBegins: d.next_term || null,
    },
    columns,
    subjects,
    affective,
    psychomotor,
    remarks: {
      teacher: teacherRemark,
      principal: principalRemark,
    },
    availableTerms:
      reports.length > 0
        ? reports.map((r, i) => ({
            termId: r.id.split(":")[0] || String(i + 1),
            termName: r.d?.term || `Term ${i + 1}`,
            academicYear: r.d?.yr || "Session",
          }))
        : [],
  };
}
