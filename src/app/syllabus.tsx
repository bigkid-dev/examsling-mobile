/** Ported from renderSyllabus() -- accordion of subjects and weekly topics. */
import { router } from "expo-router";
import { BookOpen, ChevronDown, ChevronUp } from "lucide-react-native";
import { useState } from "react";
import { Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import { Body, Header, StateMessage } from "@/components/ui";
import { useI18n } from "@/i18n";
import { useChildData } from "@/lib/child-data";
import { useSession } from "@/lib/session";
import { font, radius, useTheme } from "@/theme";

export default function SyllabusScreen() {
  const { t, tn } = useI18n();
  const { c } = useTheme();
  const { child } = useSession();
  const { syllabus } = useChildData();
  const [expanded, setExpanded] = useState<string | number | null>(null);

  const list: any[] = syllabus?.syllabuses || [];

  return (
    <SafeAreaView style={[s.fill, { backgroundColor: c.paper }]} edges={["top"]}>
      <ScrollView contentContainerStyle={s.scroll}>
        <Header
          title={t("syllabus.title")}
          subtitle={t("syllabus.subtitle", { className: child?.className ?? "" })}
          onBack={() => router.back()}
          backLabel={t("common.close")}
        />
        <Body>
          {list.length > 0 ? (
            list.map((item) => {
              const open = expanded === item.syllabus.id;
              return (
                <View key={item.syllabus.id} style={[s.acc, { backgroundColor: c.card }]}>
                  <Pressable
                    onPress={() => setExpanded(open ? null : item.syllabus.id)}
                    accessibilityRole="button"
                    accessibilityState={{ expanded: open }}
                    style={({ pressed }) => [s.row, pressed ? { backgroundColor: c.chip } : null]}
                  >
                    <View style={s.rowIc}>
                      <BookOpen size={18} color={c.accent} />
                    </View>
                    <View style={s.rowText}>
                      <Text style={[s.rowLabel, { color: c.ink }]}>{item.syllabus.subject}</Text>
                      <Text style={[s.rowSub, { color: c.mist }]}>
                        {tn("syllabus.weeks", item.topics.length)} ·{" "}
                        {t("syllabus.progress", { pct: item.syllabus.progressPct })}
                      </Text>
                    </View>
                    {open ? (
                      <ChevronUp size={18} color={c.line} />
                    ) : (
                      <ChevronDown size={18} color={c.line} />
                    )}
                  </Pressable>
                  {open
                    ? item.topics.map((topic: any, i: number) => (
                        <View key={i} style={[s.wk, { borderTopColor: c.lineSoft }]}>
                          <Text style={[s.wkN, { color: c.mistDeep }]}>
                            {t("syllabus.week", { n: topic.weekNumber })}
                          </Text>
                          <Text style={[s.wkD, { color: c.slate }]}>{topic.topic}</Text>
                        </View>
                      ))
                    : null}
                </View>
              );
            })
          ) : (
            <StateMessage
              icon={<BookOpen size={18} color="#fff" />}
              title={t("syllabus.emptyTitle")}
              message={t("syllabus.emptyBody")}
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
  acc: { borderRadius: radius.card, overflow: "hidden", marginBottom: 12 },
  row: { flexDirection: "row", alignItems: "center", gap: 14, paddingVertical: 15, paddingHorizontal: 16 },
  rowIc: { width: 24, height: 24, alignItems: "center", justifyContent: "center" },
  rowText: { flex: 1, minWidth: 0, gap: 4 },
  rowLabel: { fontFamily: font.semibold, fontSize: 16, lineHeight: 24 },
  rowSub: { fontFamily: font.regular, fontSize: 12, lineHeight: 14 },
  wk: { flexDirection: "row", gap: 12, paddingVertical: 10, paddingHorizontal: 16, borderTopWidth: 1 },
  wkN: { fontFamily: font.semibold, fontSize: 11, letterSpacing: 0.5, width: 72 },
  wkD: { fontFamily: font.regular, fontSize: 14, lineHeight: 20, flex: 1 },
});
