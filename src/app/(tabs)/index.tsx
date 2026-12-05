/**
 * Home, ported from renderHome() in parent-app/src/App.tsx.
 *
 * The layout is deliberate and worth preserving: a dark gradient band (233deg
 * --dark -> --dark-2) carrying the crest, greeting and child chips, with the
 * "today" card pulled up 64px so it overlaps the band -- that overlap is what
 * stops the screen reading as a stack of identical cards. Below it the
 * attendance Ring sits beside three tappable lines (not a grid of stat tiles),
 * then one flat list of rows with plain caramel icons.
 */
import { router } from "expo-router";
import {
  Bell,
  BookOpen,
  CalendarDays,
  ChevronDown,
  ChevronRight,
  FileText,
  LogIn,
  Receipt,
  RefreshCw,
  User,
} from "lucide-react-native";
import { useMemo } from "react";
import { Pressable, RefreshControl, ScrollView, StyleSheet, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import Svg, { Defs, RadialGradient, Rect, Stop } from "react-native-svg";

import { Card, IconButton, Ring, Row } from "@/components/ui";
import { useI18n } from "@/i18n";
import { useChildData } from "@/lib/child-data";
import { feeStatusLabel, greetingKey, initials, syncLabel } from "@/lib/labels";
import { useSession } from "@/lib/session";
import { resolveStudentClass } from "@/lib/api";
import { countUnreadClassUpdates, getSavedSchoolInfo } from "@/lib/store";
import { font, radius, shadowLift, useTheme } from "@/theme";

export default function HomeScreen() {
  const { t, tn, fmt } = useI18n();
  const { c } = useTheme();
  const { child, linkedChildren, setActiveChild } = useSession();
  const { overview, results, notes, fees: feesData, loading, syncing, syncError, lastSyncedAt, sync, resultsVisible } =
    useChildData();

  const student =
    child ?? {
      id: 0,
      firstName: "Student",
      lastName: "",
      studentUid: "EXS-STD",
      className: "Class",
      arm: "A",
    };

  const att = overview?.attendance;
  const attRate = att?.attendanceRate;
  const fees = overview?.fees ?? feesData;
  const feeCleared = fees?.isCleared ?? false;
  const isInSchool = att?.isInSchool ?? false;
  const hasLeft = Boolean(att?.todayArrival && att?.todayDeparture);
  const lastAttendanceDate = att?.lastAttendanceDate;
  const attendedToday =
    Boolean(lastAttendanceDate) && lastAttendanceDate === new Date().toISOString().split("T")[0];
  const openWork = overview?.activeAssignmentsCount ?? 0;
  const notesList = notes?.notes || [];
  const notesUnread = notesList.filter((n: any) => !n.progress?.completed).length;
  const avg = resultsVisible ? results?.card?.summary?.averagePct : null;
  const canSwitch = linkedChildren.length > 1;
  const schoolName = getSavedSchoolInfo().name || student.className;

  const unreadUpdates = useMemo(() => {
    if (!child) return 0;
    const r = resolveStudentClass(child.id);
    return countUnreadClassUpdates(r.classId, r.arm);
  }, [child, overview]);

  const status = isInSchool
    ? { tone: "success" as const, label: t("home.status.inSchool") }
    : hasLeft
      ? { tone: "muted" as const, label: t("home.status.left") }
      : { tone: "muted" as const, label: t("home.status.notIn") };

  const pillColor = status.tone === "success" ? c.success : c.mistDeep;
  const pillBg = status.tone === "success" ? c.successSoft : c.chip;

  return (
    <View style={[s.fill, { backgroundColor: c.paper }]}>
      <ScrollView
        contentContainerStyle={s.scroll}
        refreshControl={
          <RefreshControl refreshing={syncing} onRefresh={sync} tintColor={c.accent} />
        }
      >
        {/* ---- dark band -------------------------------------------------- */}
        <View style={[s.band, { backgroundColor: c.dark }]}>
          {/* 233deg --dark -> --dark-2, plus the caramel light-leak that keeps
              the band from reading as flat black. */}
          <Svg style={StyleSheet.absoluteFill as any} width="100%" height="100%">
            <Defs>
              <RadialGradient id="leak" cx="88%" cy="6%" r="78%">
                <Stop offset="0" stopColor={c.accent} stopOpacity={0.34} />
                <Stop offset="0.55" stopColor={c.dark2} stopOpacity={0.9} />
                <Stop offset="1" stopColor={c.dark} stopOpacity={1} />
              </RadialGradient>
            </Defs>
            <Rect x="0" y="0" width="100%" height="100%" fill="url(#leak)" />
          </Svg>

          <SafeAreaView edges={["top"]}>
            <View style={s.bandInner}>
              <View style={s.top}>
                <View style={s.crest}>
                  <Text style={[s.crestText, { color: c.accent }]}>{initials(student)}</Text>
                </View>
                <View style={s.topText}>
                  <Text style={[s.greet, { color: c.onDarkDim }]}>{t(greetingKey())}</Text>
                  <Text style={s.school} numberOfLines={2}>
                    {schoolName}
                  </Text>
                </View>
                <IconButton onPress={sync} label={t("common.syncNow")}>
                  <RefreshCw size={19} color="#fff" />
                </IconButton>
                <IconButton onPress={() => router.push("/(tabs)/me")} label={t("home.account")}>
                  <User size={19} color="#fff" />
                </IconButton>
              </View>

              <Pressable onPress={sync} style={s.syncNote} accessibilityRole="button">
                <Text style={[s.syncNoteText, { color: c.onDarkDim }]}>
                  {syncLabel({ syncing, syncError, lastSyncedAt }, t, fmt)}
                </Text>
              </Pressable>

              {canSwitch ? (
                <ScrollView
                  horizontal
                  showsHorizontalScrollIndicator={false}
                  contentContainerStyle={s.kids}
                >
                  {linkedChildren.map((k) => {
                    const on = k.id === student.id;
                    return (
                      <Pressable
                        key={k.id}
                        onPress={() => setActiveChild(k)}
                        accessibilityRole="tab"
                        accessibilityState={{ selected: on }}
                        style={[s.kid, { backgroundColor: on ? c.accent : c.darkField }]}
                      >
                        <View style={s.kidMark}>
                          <Text style={[s.kidMarkText, { color: on ? "#fff" : c.darkText }]}>
                            {initials(k)}
                          </Text>
                        </View>
                        <Text
                          style={[
                            s.kidName,
                            { color: on ? "#fff" : c.darkText, fontFamily: on ? font.semibold : font.regular },
                          ]}
                        >
                          {k.firstName}
                        </Text>
                      </Pressable>
                    );
                  })}
                </ScrollView>
              ) : null}
            </View>
          </SafeAreaView>
        </View>

        {/* ---- body, overlapping the band by 64px ------------------------- */}
        <View style={s.body}>
          {loading ? (
            <View style={[s.today, { backgroundColor: c.card }]}>
              {[16, 26, 44, 56].map((h, i) => (
                <View key={i} style={[s.sk, { height: h, backgroundColor: c.lineSoft }]} />
              ))}
            </View>
          ) : (
            <View style={[s.today, { backgroundColor: c.card }, shadowLift]}>
              <View style={s.todayHead}>
                <View style={s.flex1}>
                  <Text style={[s.kicker, { color: c.mist }]}>{t("home.today")}</Text>
                  <View style={s.todayNameRow}>
                    <Text style={[s.todayName, { color: c.ink }]}>
                      {student.firstName} {student.lastName}
                    </Text>
                    {canSwitch ? <ChevronDown size={18} color={c.mist} /> : null}
                  </View>
                  <Text style={[s.todayMeta, { color: c.mist }]}>
                    {student.className}
                    {student.arm ? ` (${student.arm})` : ""} · {student.studentUid}
                  </Text>
                </View>
                <View style={[s.pill, { backgroundColor: pillBg }]}>
                  <Text style={[s.pillText, { color: pillColor }]}>{status.label}</Text>
                </View>
              </View>

              <View style={[s.todayTimes, { borderTopColor: c.lineSoft }]}>
                <View style={s.todayTime}>
                  <LogIn size={14} color={c.mist} />
                  {lastAttendanceDate ? (
                    attendedToday ? (
                      <Text style={[s.todayTimeText, { color: c.mist }]}>
                        <Text style={{ color: c.success, fontFamily: font.semibold }}>
                          {t("home.present")}
                        </Text>{" "}
                        {fmt.numericDate(lastAttendanceDate)}
                      </Text>
                    ) : (
                      <Text style={[s.todayTimeText, { color: c.mist }]}>
                        {t("home.lastAttendance")}{" "}
                        <Text style={{ fontFamily: font.semibold, color: c.ink }}>
                          {fmt.numericDate(lastAttendanceDate)}
                        </Text>
                      </Text>
                    )
                  ) : (
                    <Text style={[s.todayTimeText, { color: c.mist }]}>
                      {t("home.noAttendanceYet")}
                    </Text>
                  )}
                </View>
              </View>
            </View>
          )}

          {/* ---- ring + three lines (not a tile grid) --------------------- */}
          <View style={[s.overview, { backgroundColor: c.card }]}>
            <Pressable
              onPress={() => router.push("/attend")}
              accessibilityRole="button"
              accessibilityLabel={t("home.attendance")}
              style={s.overviewRing}
            >
              <Ring value={attRate ?? null} />
              <Text style={[s.overviewRingK, { color: c.mist }]}>{t("home.attendance")}</Text>
            </Pressable>
            <View style={[s.overviewRows, { borderLeftColor: c.lineSoft }]}>
              <OvRow
                k={t("home.thisTerm")}
                v={attRate != null ? t("home.attendanceValue", { pct: attRate }) : "—"}
                onPress={() => router.push("/attend")}
              />
              <OvRow
                k={t("home.results")}
                v={
                  !resultsVisible
                    ? t("results.offTitle")
                    : avg != null
                      ? `${avg}%`
                      : t("home.noResults")
                }
                onPress={() => router.push("/(tabs)/results")}
              />
              <OvRow
                k={t("home.assignments")}
                v={openWork > 0 ? tn("home.openWork", openWork) : t("home.nothingDue")}
                accent={openWork > 0}
                onPress={() => router.push("/(tabs)/work")}
              />
            </View>
          </View>

          {/* ---- one flat list ------------------------------------------- */}
          <View style={[s.list, { backgroundColor: c.card }]}>
            <Row
              icon={<Receipt size={20} color={c.accent} />}
              label={t("home.fees")}
              value={feeStatusLabel(fees, t)}
              tone={!fees?.hasFees ? undefined : feeCleared ? "success" : "warn"}
              onPress={() => router.push("/fees")}
            />
            <Row
              icon={<CalendarDays size={20} color={c.accent} />}
              label={t("home.timetable")}
              value={t("home.timetableValue")}
              onPress={() => router.push("/timetable")}
            />
            <Row
              icon={<BookOpen size={20} color={c.accent} />}
              label={t("home.syllabus")}
              value={t("home.syllabusValue")}
              onPress={() => router.push("/syllabus")}
            />
            {notesList.length > 0 ? (
              <Row
                icon={<FileText size={20} color={c.accent} />}
                label={t("notes.title")}
                value={notesUnread > 0 ? <Badge text={String(notesUnread)} /> : t("notes.done")}
                onPress={() => router.push("/notes")}
              />
            ) : null}
            <Row
              icon={<Bell size={20} color={c.accent} />}
              label={t("home.classUpdates")}
              value={
                unreadUpdates > 0 ? <Badge text={tn("home.newMessages", unreadUpdates)} /> : ""
              }
              onPress={() => router.push("/news")}
              last
            />
          </View>
        </View>
      </ScrollView>
    </View>
  );
}

function OvRow({
  k,
  v,
  accent,
  onPress,
}: {
  k: string;
  v: string;
  accent?: boolean;
  onPress: () => void;
}) {
  const { c } = useTheme();
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      style={({ pressed }) => [s.ovRow, pressed ? { backgroundColor: c.chip } : null]}
    >
      <Text style={[s.ovK, { color: c.mist }]} numberOfLines={1}>
        {k}
      </Text>
      <Text style={[s.ovV, { color: accent ? c.accent : c.ink }]} numberOfLines={1}>
        {v}
      </Text>
      <ChevronRight size={16} color={c.line} />
    </Pressable>
  );
}

function Badge({ text }: { text: string }) {
  const { c } = useTheme();
  return (
    <View style={[s.badge, { backgroundColor: c.accent }]}>
      <Text style={s.badgeText}>{text}</Text>
    </View>
  );
}

const s = StyleSheet.create({
  fill: { flex: 1 },
  scroll: { paddingBottom: 16 },
  flex1: { flex: 1, minWidth: 0 },

  band: { paddingBottom: 80, overflow: "hidden" },
  bandInner: { paddingHorizontal: 24, paddingTop: 24 },
  top: { flexDirection: "row", alignItems: "center", gap: 12 },
  crest: {
    width: 48,
    height: 48,
    borderRadius: 14,
    backgroundColor: "#fff",
    alignItems: "center",
    justifyContent: "center",
  },
  crestText: { fontFamily: font.semibold, fontSize: 17 },
  topText: { flex: 1, minWidth: 0 },
  greet: { fontFamily: font.regular, fontSize: 12, lineHeight: 14 },
  school: { fontFamily: font.semibold, fontSize: 18, color: "#fff", lineHeight: 24, marginTop: 4 },
  syncNote: { flexDirection: "row", alignItems: "center", gap: 6, marginTop: 8 },
  syncNoteText: { fontFamily: font.regular, fontSize: 12, lineHeight: 14 },

  kids: { gap: 16, marginTop: 16, paddingBottom: 2 },
  kid: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    paddingVertical: 6,
    paddingLeft: 6,
    paddingRight: 12,
    borderRadius: radius.input,
  },
  kidMark: {
    width: 28,
    height: 28,
    borderRadius: radius.chip,
    backgroundColor: "rgba(255,255,255,0.12)",
    alignItems: "center",
    justifyContent: "center",
  },
  kidMarkText: { fontFamily: font.semibold, fontSize: 11 },
  kidName: { fontSize: 14, lineHeight: 21 },

  // .home-body margin-top: -64px -- the overlap that gives the screen depth.
  body: { marginTop: -64, paddingHorizontal: 24 },

  today: { borderRadius: radius.card, padding: 16, marginBottom: 16 },
  todayHead: { flexDirection: "row", alignItems: "flex-start", justifyContent: "space-between", gap: 10 },
  kicker: { fontFamily: font.regular, fontSize: 12, lineHeight: 14 },
  todayNameRow: { flexDirection: "row", alignItems: "center", marginTop: 4 },
  todayName: { fontFamily: font.semibold, fontSize: 20, lineHeight: 30 },
  todayMeta: { fontFamily: font.regular, fontSize: 12, lineHeight: 14, marginTop: 4 },
  pill: {
    paddingVertical: 6,
    paddingHorizontal: 10,
    borderRadius: radius.chip,
  },
  pillText: { fontFamily: font.semibold, fontSize: 12, lineHeight: 14 },
  todayTimes: { flexDirection: "row", gap: 20, marginTop: 14, paddingTop: 14, borderTopWidth: 1 },
  todayTime: { flexDirection: "row", alignItems: "center", gap: 6, flex: 1 },
  todayTimeText: { fontFamily: font.regular, fontSize: 12, lineHeight: 16 },

  sk: { borderRadius: radius.chip, marginBottom: 10 },

  overview: {
    flexDirection: "row",
    alignItems: "stretch",
    gap: 8,
    borderRadius: radius.card,
    paddingVertical: 12,
    paddingLeft: 16,
    paddingRight: 8,
    marginBottom: 16,
  },
  overviewRing: { alignItems: "center", justifyContent: "center", gap: 4, paddingRight: 8 },
  overviewRingK: { fontFamily: font.regular, fontSize: 11, lineHeight: 14 },
  overviewRows: { flex: 1, minWidth: 0, justifyContent: "center", borderLeftWidth: 1, paddingLeft: 8 },
  ovRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    paddingVertical: 7,
    paddingLeft: 8,
    paddingRight: 4,
    borderRadius: radius.chip,
  },
  // 68px matched the web rule but clipped "Assignments" in RN; 78 fits it.
  ovK: { fontFamily: font.regular, fontSize: 12, width: 78, lineHeight: 14 },
  ovV: { flex: 1, minWidth: 0, fontFamily: font.semibold, fontSize: 13, lineHeight: 17 },

  list: { borderRadius: radius.card, overflow: "hidden", marginBottom: 16 },
  badge: { paddingVertical: 4, paddingHorizontal: 8, borderRadius: radius.chip },
  badgeText: { fontFamily: font.semibold, fontSize: 12, color: "#fff" },
});
