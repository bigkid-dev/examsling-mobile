/** Ported from renderNotes() -- lesson notes grouped by subject. */
import { router } from "expo-router";
import { Check, ChevronRight, FileText } from "lucide-react-native";
import { Fragment, useMemo } from "react";
import { Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import { Body, Header, StateMessage } from "@/components/ui";
import { useI18n } from "@/i18n";
import { useChildData } from "@/lib/child-data";
import { computeReaderSteps } from "@/lib/reader-steps";
import { useSession } from "@/lib/session";
import { font, radius, useTheme } from "@/theme";

export default function NotesScreen() {
  const { t } = useI18n();
  const { c } = useTheme();
  const { child } = useSession();
  const { notes: notesData } = useChildData();

  const notes: any[] = notesData?.notes || [];
  const bySubject = useMemo(() => {
    const m = new Map<string, any[]>();
    for (const n of notes) {
      const list = m.get(n.subject) || [];
      list.push(n);
      m.set(n.subject, list);
    }
    return m;
  }, [notes]);

  return (
    <SafeAreaView style={[s.fill, { backgroundColor: c.paper }]} edges={["top"]}>
      <ScrollView contentContainerStyle={s.scroll}>
        <Header
          title={t("notes.title")}
          subtitle={t("notes.subtitle", { name: child?.firstName ?? "" })}
          onBack={() => router.back()}
          backLabel={t("common.close")}
        />
        <Body>
          {notes.length === 0 ? (
            <StateMessage
              icon={<FileText size={18} color="#fff" />}
              title={t("notes.emptyTitle")}
              message={t("notes.emptyBody")}
            />
          ) : (
            Array.from(bySubject.entries()).map(([subject, list]) => (
              <Fragment key={subject}>
                <Text style={[s.sectionLabel, { color: c.ink }]}>{subject}</Text>
                <View style={[s.list, { backgroundColor: c.card }]}>
                  {list.map((n, i) => {
                    const total = computeReaderSteps(n.blocks).length;
                    const done = Math.min(n.progress?.sectionIndex ?? 0, total);
                    const pct = total > 0 ? Math.round((done / total) * 100) : 0;
                    const completed = Boolean(n.progress?.completed);
                    return (
                      <Pressable
                        key={n.id}
                        onPress={() => router.push({ pathname: "/note-reader", params: { id: String(n.id) } })}
                        accessibilityRole="button"
                        style={({ pressed }) => [
                          s.row,
                          {
                            borderBottomColor: c.lineSoft,
                            borderBottomWidth: i === list.length - 1 ? 0 : 1,
                          },
                          pressed ? { backgroundColor: c.chip } : null,
                        ]}
                      >
                        <View style={[s.rowIc, { backgroundColor: c.accentSoft }]}>
                          {completed ? (
                            <Check size={18} color={c.accent} />
                          ) : (
                            <FileText size={18} color={c.accent} />
                          )}
                        </View>
                        <View style={s.rowText}>
                          <Text style={[s.rowLabel, { color: c.ink }]}>{n.title}</Text>
                          <Text style={[s.rowSub, { color: c.mist }]}>
                            {completed
                              ? t("notes.done")
                              : pct > 0
                                ? t("notes.inProgress", { pct })
                                : t("notes.unread")}
                          </Text>
                          {!completed ? (
                            <View style={[s.bar, { backgroundColor: c.lineSoft }]}>
                              <View style={[s.barFill, { backgroundColor: c.accent, width: `${pct}%` }]} />
                            </View>
                          ) : null}
                        </View>
                        <ChevronRight size={18} color={c.line} />
                      </Pressable>
                    );
                  })}
                </View>
              </Fragment>
            ))
          )}
        </Body>
      </ScrollView>
    </SafeAreaView>
  );
}

const s = StyleSheet.create({
  fill: { flex: 1 },
  scroll: { flexGrow: 1, paddingBottom: 24 },
  sectionLabel: { fontFamily: font.semibold, fontSize: 16, lineHeight: 24, marginTop: 8, marginBottom: 12 },
  list: { borderRadius: radius.card, overflow: "hidden", marginBottom: 16 },
  row: { flexDirection: "row", alignItems: "center", gap: 14, paddingVertical: 15, paddingHorizontal: 16 },
  rowIc: { width: 36, height: 36, borderRadius: 18, alignItems: "center", justifyContent: "center" },
  rowText: { flex: 1, minWidth: 0, gap: 4 },
  rowLabel: { fontFamily: font.semibold, fontSize: 16, lineHeight: 24 },
  rowSub: { fontFamily: font.regular, fontSize: 12, lineHeight: 14 },
  bar: { width: "100%", height: 4, borderRadius: 4, overflow: "hidden", marginTop: 6 },
  barFill: { height: "100%", borderRadius: 4 },
});
