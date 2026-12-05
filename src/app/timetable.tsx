/** Ported from renderTimetable() -- published per class from the desktop app. */
import { router } from "expo-router";
import { CalendarDays } from "lucide-react-native";
import { ScrollView, StyleSheet, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import { Body, Header, StateMessage } from "@/components/ui";
import { useI18n } from "@/i18n";
import { useSession } from "@/lib/session";
import { selectTimetable } from "@/lib/store";
import { font, radius, useTheme } from "@/theme";

export default function TimetableScreen() {
  const { t } = useI18n();
  const { c } = useTheme();
  const { child } = useSession();
  const tt = selectTimetable(child?.id || 0);

  return (
    <SafeAreaView style={[s.fill, { backgroundColor: c.paper }]} edges={["top"]}>
      <ScrollView contentContainerStyle={s.scroll}>
        <Header
          title={t("timetable.title")}
          subtitle={t("timetable.subtitle", { className: child?.className ?? "" })}
          onBack={() => router.back()}
          backLabel={t("common.close")}
        />
        <Body>
          {!tt.hasTimetable ? (
            <StateMessage
              icon={<CalendarDays size={18} color="#fff" />}
              title={t("timetable.emptyTitle")}
              message={t("timetable.emptyBody")}
            />
          ) : (
            <>
              {tt.name ? <Text style={[s.sectionLabel, { color: c.ink }]}>{tt.name}</Text> : null}
              {tt.days.map((day) => (
                <View key={day.day} style={s.day}>
                  <Text style={[s.dayName, { color: c.ink }]}>{day.day}</Text>
                  <View style={[s.slots, { backgroundColor: c.card }]}>
                    {day.slots.map((sl, i) => (
                      <View
                        key={sl.slotIndex}
                        style={[
                          s.slot,
                          {
                            borderBottomColor: c.lineSoft,
                            borderBottomWidth: i === day.slots.length - 1 ? 0 : 1,
                          },
                          // Breaks read as a quieter band, as on the web.
                          sl.breakKind ? { backgroundColor: c.chip } : null,
                        ]}
                      >
                        <View style={s.time}>
                          <Text style={[s.timeStart, { color: c.accent }]}>{sl.start}</Text>
                          <Text style={[s.timeEnd, { color: c.mist }]}>{sl.end}</Text>
                        </View>
                        <View style={s.detail}>
                          <Text style={[s.subject, { color: c.ink }]}>
                            {sl.breakKind ? t("timetable.break") : sl.subject || t("timetable.free")}
                          </Text>
                          <Text style={[s.meta, { color: c.mist }]}>
                            {!sl.breakKind && sl.periodNumber != null
                              ? t("timetable.period", { n: sl.periodNumber })
                              : ""}
                            {sl.teacher ? ` · ${sl.teacher}` : ""}
                            {sl.room ? ` · ${sl.room}` : ""}
                          </Text>
                        </View>
                      </View>
                    ))}
                  </View>
                </View>
              ))}
            </>
          )}
        </Body>
      </ScrollView>
    </SafeAreaView>
  );
}

const s = StyleSheet.create({
  fill: { flex: 1 },
  scroll: { flexGrow: 1, paddingBottom: 24 },
  sectionLabel: { fontFamily: font.semibold, fontSize: 16, lineHeight: 24, marginBottom: 12 },
  day: { marginBottom: 18 },
  dayName: { fontFamily: font.semibold, fontSize: 13, marginBottom: 8 },
  slots: { borderRadius: radius.card, overflow: "hidden" },
  slot: { flexDirection: "row", alignItems: "center", gap: 14, paddingVertical: 12, paddingHorizontal: 16 },
  time: { width: 58 },
  timeStart: { fontFamily: font.semibold, fontSize: 12, lineHeight: 16 },
  timeEnd: { fontFamily: font.regular, fontSize: 12, lineHeight: 16 },
  detail: { flex: 1, minWidth: 0 },
  subject: { fontFamily: font.semibold, fontSize: 14, lineHeight: 19 },
  meta: { fontFamily: font.regular, fontSize: 12, lineHeight: 17, marginTop: 2 },
});
