/** Ported from renderAssignments() -- the Work tab. */
import { ClipboardList, Clock } from "lucide-react-native";
import { useState } from "react";
import { Pressable, RefreshControl, ScrollView, StyleSheet, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import { Body, Header, StateMessage } from "@/components/ui";
import { useI18n } from "@/i18n";
import { useChildData } from "@/lib/child-data";
import { useSession } from "@/lib/session";
import { font, radius, useTheme } from "@/theme";

export default function WorkScreen() {
  const { t, fmt } = useI18n();
  const { c } = useTheme();
  const { child } = useSession();
  const { assignments, syncing, sync } = useChildData();
  const [expanded, setExpanded] = useState<string | number | null>(null);

  const list: any[] = assignments?.assignments || [];

  return (
    <SafeAreaView style={[s.fill, { backgroundColor: c.paper }]} edges={["top"]}>
      <ScrollView
        contentContainerStyle={s.scroll}
        refreshControl={<RefreshControl refreshing={syncing} onRefresh={sync} tintColor={c.accent} />}
      >
        <Header title={t("work.title")} subtitle={t("work.subtitle", { name: child?.firstName ?? "" })} />
        <Body>
          {list.length > 0 ? (
            list.map((a) => {
              const open = expanded === a.id;
              return (
                <Pressable
                  key={a.id}
                  onPress={() => setExpanded(open ? null : a.id)}
                  accessibilityRole="button"
                  accessibilityState={{ expanded: open }}
                  style={[s.workCard, { backgroundColor: c.card }]}
                >
                  <View style={[s.tag, { backgroundColor: c.accentSoft }]}>
                    <Text style={[s.tagText, { color: c.accent }]}>{a.subject}</Text>
                  </View>
                  <Text style={[s.workTitle, { color: c.ink }]}>{a.title}</Text>
                  <View style={s.workFoot}>
                    <Clock size={14} color={c.mist} />
                    <Text style={[s.workFootText, { color: c.mist }]}>
                      {a.dueDate ? t("work.due", { date: fmt.shortDate(a.dueDate) }) : t("work.dueThisTerm")}
                    </Text>
                    <View style={[s.tag, { backgroundColor: c.warnSoft }]}>
                      <Text style={[s.tagText, { color: c.warn }]}>{t("work.open")}</Text>
                    </View>
                  </View>
                  {open && a.description ? (
                    <Text style={[s.workDesc, { color: c.slate, borderTopColor: c.lineSoft }]}>
                      {a.description}
                    </Text>
                  ) : null}
                </Pressable>
              );
            })
          ) : (
            <StateMessage
              icon={<ClipboardList size={18} color="#fff" />}
              title={t("work.emptyTitle")}
              message={t("work.emptyBody")}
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
  workCard: { borderRadius: radius.card, padding: 16, marginBottom: 16, alignItems: "flex-start" },
  tag: { paddingVertical: 4, paddingHorizontal: 8, borderRadius: radius.chip },
  tagText: { fontFamily: font.semibold, fontSize: 12, lineHeight: 14 },
  workTitle: { fontFamily: font.semibold, fontSize: 16, marginTop: 8, lineHeight: 24 },
  workFoot: { flexDirection: "row", alignItems: "center", gap: 8, marginTop: 12 },
  workFootText: { fontFamily: font.regular, fontSize: 12, lineHeight: 14 },
  workDesc: {
    marginTop: 12,
    paddingTop: 12,
    borderTopWidth: 1,
    fontFamily: font.light,
    fontSize: 14,
    lineHeight: 21,
  },
});
