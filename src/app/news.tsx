/**
 * Ported from renderActivities() -- class updates.
 *
 * Three sections, in the order a parent cares about: dated notices still
 * ahead (these also drive the phone's alerts, so a parent who dismissed one
 * can still find it), plain pushed messages, then the teaching activity feed.
 */
import { router } from "expo-router";
import * as WebBrowser from "expo-web-browser";
import { Bell, FileText, Info } from "lucide-react-native";
import { Fragment, useMemo } from "react";
import { Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import { Body, Card, Header, StateMessage } from "@/components/ui";
import { useI18n } from "@/i18n";
import { resolveStudentClass } from "@/lib/api";
import { useChildData } from "@/lib/child-data";
import { useSession } from "@/lib/session";
import {
  markClassUpdatesSeen,
  selectNoticeMessages,
  selectUpcomingNotices,
} from "@/lib/store";
import { font, radius, useTheme } from "@/theme";

function NoticeRow({ title, message, when }: { title: string; message?: string; when: string }) {
  const { c } = useTheme();
  return (
    <View style={[s.upRow, { backgroundColor: c.card, borderColor: c.line, borderLeftColor: c.accent }]}>
      <Bell size={17} color={c.accent} style={s.upIc} />
      <View style={s.flex1}>
        <Text style={[s.upTitle, { color: c.ink }]}>{title}</Text>
        {message ? <Text style={[s.upMsg, { color: c.slate }]}>{message}</Text> : null}
        <Text style={[s.upWhen, { color: c.mist }]}>{when}</Text>
      </View>
    </View>
  );
}

export default function NewsScreen() {
  const { t, fmt } = useI18n();
  const { c } = useTheme();
  const { child } = useSession();
  const { activities } = useChildData();

  const resolved = child ? resolveStudentClass(child.id) : { classId: undefined, arm: undefined };
  const upcoming = useMemo(
    () => selectUpcomingNotices(resolved.classId, resolved.arm),
    [resolved.classId, resolved.arm]
  );
  const messages = useMemo(
    () => selectNoticeMessages(resolved.classId, resolved.arm),
    [resolved.classId, resolved.arm]
  );
  const list: any[] = activities?.activities || [];

  // Opening this screen is what clears the Home badge.
  useMemo(() => {
    markClassUpdatesSeen(resolved.classId, resolved.arm);
  }, [resolved.classId, resolved.arm]);

  function whenLabel(iso: string): string {
    const at = new Date(iso);
    const startOfToday = new Date();
    startOfToday.setHours(0, 0, 0, 0);
    const days = Math.floor((at.getTime() - startOfToday.getTime()) / 86400000);
    const time = fmt.time(iso);
    if (days === 0) return `${t("upcoming.today")} · ${time}`;
    if (days === 1) return `${t("upcoming.tomorrow")} · ${time}`;
    return t("upcoming.at", { date: fmt.shortDate(iso), time });
  }

  async function openMaterial(url: string) {
    // In-app browser rather than a raw link: it keeps the parent in the app
    // and works without a default-browser round trip.
    await WebBrowser.openBrowserAsync(url);
  }

  const nothing = upcoming.length === 0 && messages.length === 0 && list.length === 0;

  return (
    <SafeAreaView style={[s.fill, { backgroundColor: c.paper }]} edges={["top"]}>
      <ScrollView contentContainerStyle={s.scroll}>
        <Header
          title={t("news.title")}
          subtitle={t("news.subtitle")}
          onBack={() => router.back()}
          backLabel={t("common.close")}
        />
        <Body>
          {upcoming.length > 0 ? (
            <>
              <Text style={[s.sectionLabel, { color: c.ink }]}>{t("upcoming.title")}</Text>
              <View style={s.upList}>
                {upcoming.map((n) => (
                  <NoticeRow
                    key={`${n.id}-${n.at}`}
                    title={n.title}
                    message={n.message}
                    when={whenLabel(n.at)}
                  />
                ))}
              </View>
            </>
          ) : null}

          {messages.length > 0 ? (
            <>
              <Text style={[s.sectionLabel, { color: c.ink }]}>{t("news.fromSchool")}</Text>
              <View style={s.upList}>
                {messages.map((n) => (
                  <NoticeRow
                    key={n.id}
                    title={n.title}
                    message={n.message}
                    when={fmt.shortDate(n.at)}
                  />
                ))}
              </View>
            </>
          ) : null}

          {(upcoming.length > 0 || messages.length > 0) && list.length > 0 ? (
            <Text style={[s.sectionLabel, { color: c.ink }]}>{t("news.title")}</Text>
          ) : null}

          {list.length > 0
            ? list.map((item) => {
                const live =
                  item.fileUrl &&
                  (!item.fileExpiresAt || new Date(item.fileExpiresAt).getTime() > Date.now());
                return (
                  <Card key={item.id}>
                    <View style={s.postMeta}>
                      <View style={[s.tag, { backgroundColor: c.accentSoft }]}>
                        <Text style={[s.tagText, { color: c.accent }]}>{item.subject}</Text>
                      </View>
                      <Text style={[s.postDate, { color: c.mist }]}>
                        {item.date ? fmt.shortDate(item.date) : t("news.latest")}
                      </Text>
                    </View>
                    <Text style={[s.postTitle, { color: c.ink }]}>{item.topic}</Text>
                    {item.summary ? (
                      <Text style={[s.postText, { color: c.slate }]}>{item.summary}</Text>
                    ) : null}
                    {item.fileUrl ? (
                      live ? (
                        <Pressable
                          onPress={() => openMaterial(item.fileUrl)}
                          accessibilityRole="button"
                          style={[s.postFile, { backgroundColor: c.accent }]}
                        >
                          <FileText size={16} color="#fff" />
                          <Text style={s.postFileText}>{t("news.openMaterial")}</Text>
                        </Pressable>
                      ) : (
                        <View style={[s.postFile, { backgroundColor: c.chip }]}>
                          <Info size={16} color={c.mist} />
                          <Text style={[s.postFileText, { color: c.mist }]}>
                            {t("news.materialExpired")}
                          </Text>
                        </View>
                      )
                    ) : null}
                  </Card>
                );
              })
            : null}

          {nothing ? (
            <StateMessage
              icon={<Bell size={18} color="#fff" />}
              title={t("news.emptyTitle")}
              message={t("news.emptyBody")}
            />
          ) : null}
        </Body>
      </ScrollView>
    </SafeAreaView>
  );
}

const s = StyleSheet.create({
  fill: { flex: 1 },
  scroll: { flexGrow: 1, paddingBottom: 24 },
  flex1: { flex: 1, minWidth: 0 },
  sectionLabel: { fontFamily: font.semibold, fontSize: 16, lineHeight: 24, marginTop: 8, marginBottom: 12 },

  upList: { gap: 10, marginBottom: 4 },
  upRow: {
    flexDirection: "row",
    gap: 12,
    borderWidth: 1,
    borderLeftWidth: 3,
    borderRadius: radius.input,
    paddingVertical: 12,
    paddingHorizontal: 14,
  },
  upIc: { marginTop: 1 },
  upTitle: { fontFamily: font.semibold, fontSize: 14.5, lineHeight: 20 },
  upMsg: { fontFamily: font.regular, fontSize: 13, lineHeight: 19, marginTop: 2 },
  upWhen: { fontFamily: font.semibold, fontSize: 12, marginTop: 6 },

  postMeta: { flexDirection: "row", alignItems: "center", gap: 8, marginBottom: 8 },
  tag: { paddingVertical: 4, paddingHorizontal: 8, borderRadius: radius.chip },
  tagText: { fontFamily: font.semibold, fontSize: 12, lineHeight: 14 },
  postDate: { fontFamily: font.regular, fontSize: 12, lineHeight: 14 },
  postTitle: { fontFamily: font.semibold, fontSize: 14.5, lineHeight: 20, marginTop: 2 },
  postText: { fontFamily: font.light, fontSize: 14, lineHeight: 21, marginTop: 8 },
  postFile: {
    flexDirection: "row",
    alignItems: "center",
    alignSelf: "flex-start",
    gap: 8,
    marginTop: 12,
    paddingVertical: 10,
    paddingHorizontal: 16,
    borderRadius: radius.input,
  },
  postFileText: { fontFamily: font.semibold, fontSize: 14, lineHeight: 21, color: "#fff" },
});
