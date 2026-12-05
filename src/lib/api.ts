// Supabase Cloud API client for the Holy Cross School Parent Mobile App
// Conforms strictly to docs/API_CONTRACT.md and bypasses desktop LAN

import { supabase, ensureAnonymousSession, getSupabaseUrl } from "./supabase";
import {
  applyEntityChanges,
  getSyncCursor,
  setSyncCursor,
  getLastSyncedAt,
  setLastSyncedAt,
  clearEntityCache,
  selectOverviewForStudent,
  selectResults,
  selectOfficialReportCard,
  getSavedSchoolInfo,
  selectAttendanceForStudent,
  selectFeeStatusForStudent,
  selectAssignments,
  selectSyllabuses,
  selectActivities,
  selectStudent,
  selectCourseNotes,
  getLocalNoteProgress,
  saveLocalNoteProgress,
  getPendingProgressReports,
  clearPendingProgressReports,
  saveTeacherSession,
  type NoteProgressState,
  type TeacherSession,
} from "./store";

/**
 * Assignments/syllabus/activities are scoped by the class's numeric id (what
 * the desktop app syncs as each entity's `cls`), not its display name — but
 * screens only have the display name (ChildProfile.className) to hand in.
 * Resolve the real id from the student's own synced entity instead, so
 * passing the wrong value can't silently filter everything out (or nothing).
 */
export function resolveStudentClass(studentId: number): { classId?: string; arm?: string } {
  const student = selectStudent(studentId);
  return {
    classId: student?.cls,
    arm: (student?.d?.arm as string | undefined) || undefined,
  };
}

/**
 * Sends whatever note-reading/quiz progress hasn't reached the school yet.
 * Best-effort and silent: a student reading at home with no signal must
 * still be able to keep reading, so a failure here never surfaces as an
 * error — the pending queue just tries again next sync.
 */
async function flushNoteProgress(): Promise<void> {
  const pending = getPendingProgressReports();
  if (pending.length === 0) return;
  try {
    await ensureAnonymousSession();
    const { data, error } = await supabase.rpc("report_note_progress", {
      p_items: pending.map((p) => ({
        student_id: p.studentId,
        material_id: p.materialId,
        section_index: p.sectionIndex,
        total_sections: p.totalSections,
        quiz_results: p.quizResults,
        completed: p.completed,
      })),
    });
    if (!error && data?.ok) {
      clearPendingProgressReports(pending);
    }
  } catch {
    // left in the pending queue, retried next sync
  }
}

export function getBaseUrl(): string {
  return getSupabaseUrl();
}

export function setBaseUrl(_url: string): void {
  // Maintained for backward compatibility with settings UI
}

export interface ParentUser {
  id: number;
  studentId: number;
  status: string;
}

export interface ChildProfile {
  id: number;
  firstName: string;
  lastName: string;
  studentUid: string;
  examNumber?: string | null;
  className: string;
  arm?: string | null;
  gender?: string | null;
  schoolName?: string;
}

export interface LoginResponse {
  token: string;
  expiresAt: string;
  parentAccount: ParentUser;
  student: ChildProfile;
  linkedChildren: ChildProfile[];
}

export const parentApi = {
  /**
   * Authenticates parent device using Supabase Anonymous Auth + parent_login RPC.
   * Links device auth.uid() to student record in sync.parent_links.
   */
  login: async (input: {
    studentUid: string;
    password: string;
    deviceName?: string;
  }): Promise<LoginResponse> => {
    // 1. Ensure anonymous session is active in Supabase
    await ensureAnonymousSession();

    // 2. Invoke parent_login RPC
    const normLoginId = input.studentUid.trim().toUpperCase();
    const { data, error } = await supabase.rpc("parent_login", {
      p_login_id: normLoginId,
      p_password: input.password.trim(),
      p_device_name: input.deviceName || "Android Mobile",
    });

    if (error) {
      if (error.message?.includes("permission denied for function parent_login") || (error as any).code === "42501") {
        throw new Error(
          "Cloud authentication notice: Anonymous access is not enabled. Please enable 'Allow anonymous sign-ins' in your Supabase Dashboard under Authentication -> Providers."
        );
      }
      throw new Error(`Authentication error: ${error.message}`);
    }

    if (!data || data.ok === false) {
      if (data?.error === "invalid_credentials") {
        throw new Error("Invalid Student UID or parent password.");
      }
      if (data?.error === "locked") {
        throw new Error(data.message || "Account temporarily locked due to too many failed attempts.");
      }
      throw new Error(data?.message || data?.error || "Login failed.");
    }

    // 3. Trigger initial cloud sync to populate local cache
    try {
      await parentApi.syncFeed();
    } catch (syncErr) {
      console.warn("Initial sync after login:", syncErr);
    }

    // 4. Fetch linked children
    let linkedChildren: ChildProfile[] = [];
    try {
      linkedChildren = await parentApi.listMyStudents();
    } catch {
      // Fallback if list fails
    }

    const stuObj = data.student || {};
    const fullName = stuObj.name || "";
    const nameParts = fullName.trim().split(" ");
    const lastName = nameParts[0] || "";
    const firstName = nameParts.slice(1).join(" ") || nameParts[0] || "Student";
    const studentId = parseInt(stuObj.stu, 10) || 1;

    const student: ChildProfile = {
      id: studentId,
      firstName,
      lastName,
      studentUid: normLoginId,
      examNumber: stuObj.ex_no || null,
      className: stuObj.cls_name || stuObj.cls || "Class",
      arm: null,
      gender: null,
      schoolName: getSavedSchoolInfo().name,
    };

    if (linkedChildren.length === 0) {
      linkedChildren = [student];
    }

    return {
      token: "supabase-anon-token",
      expiresAt: new Date(Date.now() + 86400000 * 30).toISOString(),
      parentAccount: { id: 1, studentId, status: "active" },
      student,
      linkedChildren,
    };
  },

  /**
   * Authenticates a teacher with the same email/password they use for the
   * admin console — anonymous auth + an application-level RPC check, same
   * shape as parent login, just a different identity on the other end.
   */
  teacherLogin: async (input: { email: string; password: string; deviceName?: string }): Promise<TeacherSession> => {
    await ensureAnonymousSession();

    const { data, error } = await supabase.rpc("teacher_login", {
      p_email: input.email.trim(),
      p_password: input.password,
      p_device_name: input.deviceName || "Android Mobile",
    });

    if (error) {
      throw new Error(`Authentication error: ${error.message}`);
    }
    if (!data || data.ok === false) {
      if (data?.error === "invalid_credentials") {
        throw new Error("Invalid email or password.");
      }
      if (data?.error === "locked") {
        throw new Error(data.message || "Account temporarily locked due to too many failed attempts.");
      }
      throw new Error(data?.message || data?.error || "Login failed.");
    }

    const t = data.teacher || {};
    const session: TeacherSession = {
      id: String(t.id ?? ""),
      name: t.name || "Teacher",
      assignments: Array.isArray(t.assignments)
        ? t.assignments.map((a: any) => ({
            classId: String(a.class_id ?? ""),
            className: a.class_name || "Class",
            subject: a.subject || "Subject",
          }))
        : [],
    };
    saveTeacherSession(session);
    return session;
  },

  /**
   * A teacher's own view of note-reading/quiz progress — scoped server-side
   * to the (class, subject) pairs they're actually assigned to teach.
   * Paginates through teacher_note_progress until there's nothing more.
   */
  teacherNoteProgress: async (): Promise<
    {
      studentId: string;
      studentName: string;
      materialId: string;
      subject: string;
      noteTitle: string;
      classId: string;
      className: string;
      sectionIndex: number;
      totalSections: number;
      quizResults: { block: number; question: number; selected: number; correct: boolean }[];
      completedAt: string | null;
    }[]
  > => {
    await ensureAnonymousSession();

    const items: any[] = [];
    let cursor = 0;
    for (let i = 0; i < 25; i++) {
      const { data, error } = await supabase.rpc("teacher_note_progress", {
        p_cursor: cursor,
        p_limit: 200,
      });
      if (error) throw new Error(`Could not load reading progress: ${error.message}`);
      if (!data) break;
      if (Array.isArray(data.items)) items.push(...data.items);
      if (typeof data.cursor === "number") cursor = data.cursor;
      if (!data.has_more) break;
    }

    return items.map((it) => ({
      studentId: String(it.student_id),
      studentName: it.student_name || "Student",
      materialId: String(it.material_id),
      subject: it.subject || "Subject",
      noteTitle: it.note_title || "Lesson note",
      classId: String(it.class_id ?? ""),
      className: it.class_name || "Class",
      sectionIndex: Number(it.section_index ?? 0),
      totalSections: Number(it.total_sections ?? 0),
      quizResults: Array.isArray(it.quiz_results) ? it.quiz_results : [],
      completedAt: it.completed_at || null,
    }));
  },

  // ----------------------------------------------------- teacher write paths
  // Everything below submits work created on a teacher's phone. Each lands in
  // a server-side inbox the school's desktop app drains on its next sync — it
  // deliberately does NOT write sync.entities directly, because a full resync
  // tombstones any entity the desktop has no copy of, which would silently
  // destroy anything authored here. Authorization is enforced server-side
  // against the teacher's own (class, subject) assignments; the screens only
  // decide what to offer, never what is permitted.

  /** Roster for one of the teacher's classes — used to build the register. */
  teacherClassRoster: async (input: {
    classId: string;
  }): Promise<{ studentId: string; name: string; examNumber: string | null }[]> => {
    await ensureAnonymousSession();
    const { data, error } = await supabase.rpc("teacher_class_roster", {
      p_class_id: input.classId,
    });
    if (error) throw new Error(`Could not load the class list: ${error.message}`);
    if (!Array.isArray(data)) return [];
    return data.map((s: any) => ({
      studentId: String(s.student_id ?? s.stu ?? ""),
      name: s.name || "Student",
      examNumber: s.exam_number || s.ex_no || null,
    }));
  },

  teacherCreateAssignment: async (input: {
    classId: string;
    subject: string;
    title: string;
    brief: string;
    dueDate: string | null;
  }): Promise<void> => {
    await ensureAnonymousSession();
    const { data, error } = await supabase.rpc("teacher_create_assignment", {
      p_class_id: input.classId,
      p_subject: input.subject,
      p_title: input.title.trim(),
      p_brief: input.brief.trim(),
      p_due_date: input.dueDate,
    });
    if (error) throw new Error(`Could not publish the assignment: ${error.message}`);
    if (data && data.ok === false) {
      throw new Error(data.message || data.error || "Could not publish the assignment.");
    }
  },

  teacherMarkAttendance: async (input: {
    classId: string;
    date: string;
    entries: { studentId: string; status: "present" | "absent" | "late" }[];
  }): Promise<void> => {
    await ensureAnonymousSession();
    const { data, error } = await supabase.rpc("teacher_mark_attendance", {
      p_class_id: input.classId,
      p_date: input.date,
      p_entries: input.entries.map((e) => ({
        student_id: e.studentId,
        status: e.status,
      })),
    });
    if (error) throw new Error(`Could not save the register: ${error.message}`);
    if (data && data.ok === false) {
      throw new Error(data.message || data.error || "Could not save the register.");
    }
  },

  /**
   * Publishes a lesson note. `blocks` is the same NoteBlock[] the desktop's
   * note editor produces — `{ type: "note", html }` reading chunks — so a
   * note written on a phone is read back by exactly the same reader, with no
   * second format to maintain.
   */
  teacherCreateContent: async (input: {
    classId: string;
    subject: string;
    title: string;
    blocks: (
      | { type: "note"; html: string }
      | { type: "quiz"; questions: { text: string; options: string[]; correctAnswer: number }[] }
    )[];
  }): Promise<void> => {
    await ensureAnonymousSession();
    const { data, error } = await supabase.rpc("teacher_create_content", {
      p_class_id: input.classId,
      p_subject: input.subject,
      p_title: input.title.trim(),
      p_blocks: input.blocks,
    });
    if (error) throw new Error(`Could not publish the content: ${error.message}`);
    if (data && data.ok === false) {
      throw new Error(data.message || data.error || "Could not publish the content.");
    }
  },

  /** What this teacher has posted for a class, so they can take one back. */
  teacherMyPosts: async (input: {
    classId: string;
    subject: string;
  }): Promise<{ seq: number; kind: string; title: string; createdAt: string }[]> => {
    await ensureAnonymousSession();
    const { data, error } = await supabase.rpc("teacher_my_posts", {
      p_class_id: input.classId,
      p_subject: input.subject,
    });
    if (error) throw new Error(`Could not load your posts: ${error.message}`);
    if (data && data.ok === false) {
      throw new Error(data.message || data.error || "Could not load your posts.");
    }
    const rows = Array.isArray(data?.posts) ? data.posts : [];
    return rows.map((r: any) => ({
      seq: Number(r.seq),
      kind: String(r.kind || ""),
      title: String(r.title || ""),
      createdAt: String(r.created_at || ""),
    }));
  },

  /** Removes a post from the students' app and from the school's records. */
  teacherDeletePost: async (input: { seq: number }): Promise<void> => {
    await ensureAnonymousSession();
    const { data, error } = await supabase.rpc("teacher_delete_post", {
      p_seq: input.seq,
    });
    if (error) throw new Error(`Could not delete the post: ${error.message}`);
    if (data && data.ok === false) {
      throw new Error(data.message || data.error || "Could not delete the post.");
    }
  },

  /**
   * The syllabus already on file for one of the teacher's classes. Teachers
   * have no entity feed of their own — get_feed is scoped to a parent's
   * linked students — so this is a dedicated read rather than a store lookup.
   */
  teacherSyllabus: async (input: {
    classId: string;
    subject: string;
  }): Promise<
    {
      id: string;
      term: string;
      topics: { weekNumber: number; topic: string; status: "pending" | "completed" }[];
    }[]
  > => {
    await ensureAnonymousSession();
    const { data, error } = await supabase.rpc("teacher_syllabus", {
      p_class_id: input.classId,
      p_subject: input.subject,
    });
    if (error) throw new Error(`Could not load the syllabus: ${error.message}`);
    if (!Array.isArray(data)) return [];
    return data.map((s: any) => ({
      id: String(s.id ?? ""),
      term: s.term || "Current term",
      topics: (Array.isArray(s.topics) ? s.topics : []).map((tp: any, i: number) => ({
        weekNumber: Number(tp.w ?? i + 1),
        topic: tp.t || "Topic",
        status: tp.s === "completed" ? "completed" : "pending",
      })),
    }));
  },

  teacherSaveSyllabus: async (input: {
    classId: string;
    subject: string;
    term: string;
    topics: { weekNumber: number; topic: string; status: "pending" | "completed" }[];
  }): Promise<void> => {
    await ensureAnonymousSession();
    const { data, error } = await supabase.rpc("teacher_save_syllabus", {
      p_class_id: input.classId,
      p_subject: input.subject,
      p_term: input.term.trim(),
      // Same compact keys the desktop's syllabus mapper uses (w/t/s), so the
      // row merges into the school's own table without a second shape.
      p_topics: input.topics.map((tp) => ({
        w: tp.weekNumber,
        t: tp.topic.trim(),
        s: tp.status,
      })),
    });
    if (error) throw new Error(`Could not save the syllabus: ${error.message}`);
    if (data && data.ok === false) {
      throw new Error(data.message || data.error || "Could not save the syllabus.");
    }
  },

  /**
   * Posts a notice for the class. `remindAt` is when the parent's phone should
   * raise it as a notification — the same `sch` list the desktop's parent
   * notices use, so one mechanism drives both.
   */
  teacherCreateNotice: async (input: {
    classId: string;
    title: string;
    message: string;
    type: string;
    remindAt: string | null;
  }): Promise<void> => {
    await ensureAnonymousSession();
    const { data, error } = await supabase.rpc("teacher_create_notice", {
      p_class_id: input.classId,
      p_title: input.title.trim(),
      p_message: input.message.trim(),
      p_type: input.type,
      p_schedules: input.remindAt ? [input.remindAt] : [],
    });
    if (error) throw new Error(`Could not send the notice: ${error.message}`);
    if (data && data.ok === false) {
      throw new Error(data.message || data.error || "Could not send the notice.");
    }
  },

  /**
   * Delta synchronizer pulling entity changes from Supabase via get_feed RPC.
   */
  syncFeed: async (): Promise<{ ok: boolean; lastSyncedAt: string | null }> => {
    await ensureAnonymousSession();

    let iterations = 0;
    const maxIterations = 10;

    while (iterations < maxIterations) {
      iterations++;
      const cursor = getSyncCursor();
      const { data, error } = await supabase.rpc("get_feed", {
        p_cursor: cursor,
        p_limit: 200,
      });

      if (error) {
        throw new Error(`Cloud sync error: ${error.message}`);
      }

      if (!data) break;

      // Handle retention floor / snapshot required
      if (data.snapshot_required) {
        clearEntityCache();
        setSyncCursor(0);
        continue;
      }

      // Apply entity changes into offline store
      if (Array.isArray(data.changes) && data.changes.length > 0) {
        applyEntityChanges(data.changes);
      }

      if (typeof data.cursor === "number" || typeof data.cursor === "string") {
        setSyncCursor(Number(data.cursor));
      }

      if (data.server_time) {
        setLastSyncedAt(data.server_time);
      }

      if (!data.has_more) {
        break;
      }
    }

    await flushNoteProgress();

    return {
      ok: true,
      lastSyncedAt: getLastSyncedAt(),
    };
  },

  /**
   * Lists all student profiles linked to this device.
   */
  listMyStudents: async (): Promise<ChildProfile[]> => {
    await ensureAnonymousSession();
    const { data, error } = await supabase.rpc("list_my_students");

    if (error) {
      throw new Error(`Failed to load linked students: ${error.message}`);
    }

    if (!Array.isArray(data)) return [];

    return data.map((item: any) => {
      const fullName = (item.name || "").trim();
      const parts = fullName.split(" ");
      const lastName = parts[0] || "";
      const firstName = parts.slice(1).join(" ") || parts[0] || "Student";

      return {
        id: parseInt(item.stu, 10) || 1,
        firstName,
        lastName,
        studentUid: item.login_id || item.uid || "EXS-STD",
        examNumber: item.ex_no || item.exam_number || null,
        className: item.cls_name || item.cls || "Class",
        arm: null,
        gender: null,
        schoolName: getSavedSchoolInfo().name,
      };
    });
  },

  /**
   * Unlinks a student from this device.
   */
  unlinkStudent: async (studentId: number | string): Promise<{ ok: boolean }> => {
    await ensureAnonymousSession();
    const { data, error } = await supabase.rpc("unlink_student", {
      p_student_id: String(studentId),
    });
    if (error) throw new Error(error.message);
    return data;
  },

  /**
   * Changes parent 8-digit password.
   */
  changePassword: async (input: {
    studentId: number | string;
    oldPassword: string;
    newPassword: string;
  }): Promise<{ ok: boolean }> => {
    await ensureAnonymousSession();
    const { data, error } = await supabase.rpc("change_parent_password", {
      p_student_id: String(input.studentId),
      p_old: input.oldPassword,
      p_new: input.newPassword,
    });
    if (error) throw new Error(error.message);
    if (!data || data.ok === false) {
      throw new Error(data?.message || data?.error || "Password change failed.");
    }
    return data;
  },

  // --------------------------------------------------------------------------
  // SCREEN DATA SELECTORS (Read directly from offline cache)
  // --------------------------------------------------------------------------

  overview: async (input: { token: string; studentId: number; student?: ChildProfile }) => {
    return selectOverviewForStudent(input.studentId, input.student);
  },

  results: async (input: { token: string; studentId: number; termId?: number }) => {
    return selectResults(input.studentId);
  },

  attendance: async (input: { token: string; studentId: number; termId?: number }) => {
    return selectAttendanceForStudent(input.studentId);
  },

  fees: async (input: { token: string; studentId: number; termId?: number }) => {
    return selectFeeStatusForStudent(input.studentId);
  },

  assignments: async (input: { token: string; studentId: number }) => {
    const resolved = resolveStudentClass(input.studentId);
    return {
      assignments: selectAssignments(resolved.classId, resolved.arm),
    };
  },

  syllabus: async (input: { token: string; studentId: number }) => {
    const resolved = resolveStudentClass(input.studentId);
    return {
      syllabuses: selectSyllabuses(resolved.classId),
    };
  },

  activities: async (input: { token: string; studentId: number }) => {
    const resolved = resolveStudentClass(input.studentId);
    return {
      activities: selectActivities(resolved.classId),
    };
  },

  courseNotes: async (input: { token: string; studentId: number }) => {
    const resolved = resolveStudentClass(input.studentId);
    const notes = selectCourseNotes(resolved.classId, resolved.arm);
    return {
      notes: notes.map((n) => ({
        ...n,
        progress: getLocalNoteProgress(input.studentId, n.id),
      })),
    };
  },

  noteProgress: (input: { studentId: number; materialId: number }): NoteProgressState => {
    return getLocalNoteProgress(input.studentId, input.materialId);
  },

  /** Saves locally immediately (works offline) and queues a report to the school. */
  saveNoteProgress: (input: { studentId: number; materialId: number; progress: NoteProgressState }): void => {
    saveLocalNoteProgress(input.studentId, input.materialId, input.progress);
    void flushNoteProgress();
  },

  reportCard: async (input: { token?: string; studentId: number; termId?: number | string }) => {
    return selectOfficialReportCard(input.studentId, input.termId);
  },
};
