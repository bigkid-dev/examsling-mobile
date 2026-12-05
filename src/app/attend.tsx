/** Ported from renderAttendance(). */
import { router } from "expo-router";
import { Calendar, Clock, LogIn, X } from "lucide-react-native";
import { ScrollView, StyleSheet, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import { Body, Header, StateMessage } from "@/components/ui";
import { useI18n } from "@/i18n";
import { useChildData } from "@/lib/child-data";
import { useSession } from "@/lib/session";
import { font, radius, useTheme } from "@/theme";

export default function AttendanceScreen() {
  const { t, fmt } = useI18n();
  const { c } = useTheme();
  const { child } = useSession();
  const { attendance: att } = useChildData();

  const rate = att?.attendanceRate;
  const present = att?.presentCount ?? 0;
  const late = att?.lateCount ?? 0;
  const absent = att?.absentCount ?? 0;
  const logs: any[] = att?.logs || [];

  return (
    <SafeAreaView style={[s.fill, { backgroundColor: c.paper }]} edges={["top"]}>
      <ScrollView contentContainerStyle={s.scroll}>
        <Header
          title={t("attendance.title")}
          subtitle={t("attendance.subtitle", { name: child?.firstName ?? "" })}
          onBack={() => router.back()}
          backLabel={t("common.close")}
        >
          <View style={s.summary}>
            <View style={[s.sumPrimary, { backgroundColor: c.card }]}>
              <Text style={[s.sumK, { color: c.mist }]}>{t("attendance.thisTerm")}</Text>
              <Text style={[s.sumV, { color: c.ink }]}>{rate != null ? `${rate}%` : "–"}</Text>
              <Text style={[s.sumG, { color: c.accent }]}>
                {t("attendance.breakdown", { present, late, absent })}
              </Text>
            </View>
            <View style={s.sumCol}>
              <View style={[s.sumSmall, { backgroundColor: c.card }]}>
                <Text style={[s.sumK, { color: c.mist }]}>{t("attendance.arrivedToday")}</Text>
                <Text style={[s.sumSmallV, { color: c.ink }]}>
                  {att?.todayArrival ? fmt.time(att.todayArrival) : "–"}
                </Text>
              </View>
              <View style={[s.sumSmall, { backgroundColor: c.card }]}>
                <Text style={[s.sumK, { color: c.mist }]}>{t("attendance.leftToday")}</Text>
                <Text style={[s.sumSmallV, { color: c.ink }]}>
                  {att?.todayDeparture ? fmt.time(att.todayDeparture) : "–"}
                </Text>
              </View>
            </View>
          </View>
        </Header>

        <Body>
          {logs.length > 0 ? (
            <>
              <Text style={[s.sectionLabel, { color: c.ink }]}>{t("attendance.history")}</Text>
              <View style={[s.list, { backgroundColor: c.card }]}>
                {logs.map((l, i) => {
                  const isAbsent = l.status === "absent";
                  const dayLabel =
                    l.isToday || l.dateStr === "Today"
                      ? t("time.today")
                      : l.date
                        ? `${fmt.weekday(l.date)}, ${fmt.shortDate(l.date)}`
                        : l.dateStr;
                  const inTime = l.inTime ?? (l.eventType === "arrival" ? l.timeStr : null);
                  const outTime = l.outTime ?? null;
                  const iconColor = isAbsent ? c.mist : l.isLate ? c.warn : c.accent;
                  return (
                    <View
                      key={i}
                      style={[
                        s.row,
                        { borderBottomColor: c.lineSoft, borderBottomWidth: i === logs.length - 1 ? 0 : 1 },
                      ]}
                    >
                      <View style={[s.dayIc, { backgroundColor: c.chip }]}>
                        {isAbsent ? (
                          <X size={18} color={iconColor} />
                        ) : l.isLate ? (
                          <Clock size={18} color={iconColor} />
                        ) : (
                          <LogIn size={18} color={iconColor} />
                        )}
                      </View>
                      <View style={s.flex1}>
                        <Text style={[s.rowLabel, { color: c.ink }]}>{dayLabel}</Text>
                        <Text style={[s.rowSub, { color: c.mist }]}>
                          {isAbsent
                            ? t("attendance.absent")
                            : l.isLate
                              ? t("attendance.late")
                              : t("attendance.onTime")}
                        </Text>
                      </View>
                      {!isAbsent && (inTime || outTime) ? (
                        <View style={s.dayTimes}>
                          {inTime ? (
                            <Text style={[s.dayTimesText, { color: c.mist }]}>
                              {t("attendance.in", { time: fmt.time(inTime) })}
                            </Text>
                          ) : null}
                          {outTime ? (
                            <Text style={[s.dayTimesText, { color: c.mist }]}>
                              {t("attendance.out", { time: fmt.time(outTime) })}
                            </Text>
                          ) : null}
                        </View>
                      ) : null}
                    </View>
                  );
                })}
              </View>
            </>
          ) : (
            <StateMessage
              icon={<Calendar size={18} color="#fff" />}
              title={t("attendance.emptyTitle")}
              message={t("attendance.emptyBody")}
            />
          )}
        </Body>
      </ScrollView>
    </SafeAreaView>
  );
}

const s = StyleSheet.create({
  fill: { flex: 1 },
  scroll: { flexGrow: 1, paddingBottom: 24 },
  flex1: { flex: 1, minWidth: 0 },

  summary: { flexDirection: "row", gap: 16 },
  sumPrimary: { flex: 1.25, borderRadius: radius.card, padding: 16 },
  sumK: { fontFamily: font.regular, fontSize: 12, lineHeight: 14 },
  sumV: { fontFamily: font.semibold, fontSize: 30, lineHeight: 36, marginTop: 8 },
  sumG: { fontFamily: font.semibold, fontSize: 12, marginTop: 8, lineHeight: 14 },
  sumCol: { flex: 1, gap: 8 },
  sumSmall: { borderRadius: radius.input, padding: 12, flex: 1, justifyContent: "center" },
  sumSmallV: { fontFamily: font.semibold, fontSize: 14, marginTop: 4 },

  sectionLabel: { fontFamily: font.semibold, fontSize: 16, lineHeight: 24, marginBottom: 12 },
  list: { borderRadius: radius.card, overflow: "hidden", marginBottom: 16 },
  row: { flexDirection: "row", alignItems: "center", gap: 14, paddingVertical: 12, paddingHorizontal: 16 },
  dayIc: { width: 44, height: 44, borderRadius: radius.input, alignItems: "center", justifyContent: "center" },
  rowLabel: { fontFamily: font.semibold, fontSize: 14, lineHeight: 21 },
  rowSub: { fontFamily: font.regular, fontSize: 12, lineHeight: 14, marginTop: 4 },
  dayTimes: { alignItems: "flex-end" },
  dayTimesText: { fontFamily: font.regular, fontSize: 12, lineHeight: 18 },
});
