/** Ported from renderResultsList() -- the Results tab. */
import { router } from "expo-router";
import { Award, BarChart3, FileText, Lock } from "lucide-react-native";
import { Pressable, RefreshControl, ScrollView, StyleSheet, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import Svg, { Defs, RadialGradient, Rect, Stop } from "react-native-svg";

import { Body, Header, Row, StateMessage } from "@/components/ui";
import { useI18n } from "@/i18n";
import { useChildData } from "@/lib/child-data";
import { useSession } from "@/lib/session";
import { font, radius, useTheme } from "@/theme";

/** "Second Term" -> "2", for the square term badge. */
function termNumber(term: string | undefined): string {
  if (!term) return "—";
  const l = term.toLowerCase();
  if (l.includes("first") || l.includes("1")) return "1";
  if (l.includes("second") || l.includes("2")) return "2";
  if (l.includes("third") || l.includes("3")) return "3";
  return term.slice(0, 1).toUpperCase();
}

function TermBadge({ term }: { term?: string }) {
  const { t } = useI18n();
  const { c } = useTheme();
  return (
    <View style={[s.termBadge, { backgroundColor: c.accentSoft }]}>
      <Text style={[s.termBadgeNum, { color: c.accent }]}>{termNumber(term)}</Text>
      <Text style={[s.termBadgeSmall, { color: c.accent }]}>
        {t("results.termBadge").toUpperCase()}
      </Text>
    </View>
  );
}

export default function ResultsScreen() {
  const { t, tn, fmt } = useI18n();
  const { c } = useTheme();
  const { child } = useSession();
  const { results, syncing, sync, resultsVisible } = useChildData();

  const childLine = child
    ? t("common.childClass", {
        name: `${child.firstName} ${child.lastName}`,
        className: child.className,
      })
    : undefined;

  const openOfficial = (termId?: string | number) =>
    router.push({ pathname: "/official-report", params: termId != null ? { termId: String(termId) } : {} });

  const card = results?.card;

  return (
    <SafeAreaView style={[s.fill, { backgroundColor: c.paper }]} edges={["top"]}>
      <ScrollView
        contentContainerStyle={s.scroll}
        refreshControl={<RefreshControl refreshing={syncing} onRefresh={sync} tintColor={c.accent} />}
      >
        <Header title={t("results.title")} subtitle={childLine} />
        <Body>
          {/* The school's switch is off: no banner into the report card, no
              term averages, nothing that leaks a score. */}
          {!resultsVisible ? (
            <StateMessage
              icon={<Lock size={18} color="#fff" />}
              title={t("results.offTitle")}
              message={t("results.offBody")}
            />
          ) : (
          <>
          {/* Dark banner -- the one deliberately loud element on this screen. */}
          <Pressable
            onPress={() => openOfficial()}
            accessibilityRole="button"
            style={[s.banner, { backgroundColor: c.dark }]}
          >
            <Svg style={StyleSheet.absoluteFill as any} width="100%" height="100%">
              <Defs>
                <RadialGradient id="resleak" cx="90%" cy="4%" r="80%">
                  <Stop offset="0" stopColor={c.accent} stopOpacity={0.3} />
                  <Stop offset="0.6" stopColor={c.dark2} stopOpacity={0.92} />
                  <Stop offset="1" stopColor={c.dark} stopOpacity={1} />
                </RadialGradient>
              </Defs>
              <Rect x="0" y="0" width="100%" height="100%" fill="url(#resleak)" />
            </Svg>

            <View style={s.badgeRow}>
              <View style={[s.badgePill, { backgroundColor: c.accent }]}>
                <Text style={s.badgePillText}>{t("results.officialBadge").toUpperCase()}</Text>
              </View>
              <View style={[s.badgePill, s.badgeViewOnly, { backgroundColor: c.darkField }]}>
                <Lock size={12} color={c.darkText} />
                <Text style={[s.badgePillText, { color: c.darkText }]}>
                  {t("results.viewOnly").toUpperCase()}
                </Text>
              </View>
            </View>
            <Text style={s.bannerTitle}>{t("results.officialTitle")}</Text>
            <Text style={[s.bannerSub, { color: c.onDarkDim }]}>{t("results.officialBody")}</Text>
            <View style={[s.bannerCta, { backgroundColor: c.accent }]}>
              <FileText size={16} color="#fff" />
              <Text style={s.bannerCtaText}>{t("results.officialOpen")} →</Text>
            </View>
          </Pressable>

          {results?.hasResults && card ? (
            <>
              <Text style={[s.sectionLabel, { color: c.ink }]}>{t("results.latest")}</Text>
              <Pressable
                onPress={() => openOfficial()}
                accessibilityRole="button"
                style={[s.termRow, s.termCard, { backgroundColor: c.card }]}
              >
                <TermBadge term={card.term?.term} />
                <View style={s.flex1}>
                  <Text style={[s.termName, { color: c.ink }]}>{card.term?.term}</Text>
                  <Text style={[s.termMeta, { color: c.mist }]}>
                    {card.term?.academicYear} · {tn("results.subjects", card.subjects?.length || 0)}
                  </Text>
                </View>
                {card.summary?.averagePct != null ? (
                  <Text style={[s.termPct, { color: c.ink }]}>{card.summary.averagePct}%</Text>
                ) : null}
              </Pressable>

              {results?.historyTerms?.length > 0 ? (
                <>
                  <Text style={[s.sectionLabel, { color: c.ink }]}>{t("results.earlier")}</Text>
                  <View style={[s.list, { backgroundColor: c.card }]}>
                    {results.historyTerms.map((term: any, i: number) => (
                      <Pressable
                        key={term.id}
                        onPress={() => openOfficial(term.id)}
                        accessibilityRole="button"
                        style={[
                          s.termRow,
                          {
                            borderBottomColor: c.lineSoft,
                            borderBottomWidth: i === results.historyTerms.length - 1 ? 0 : 1,
                          },
                        ]}
                      >
                        <TermBadge term={term.term} />
                        <View style={s.flex1}>
                          <Text style={[s.termName, { color: c.ink }]}>{term.term}</Text>
                          <Text style={[s.termMeta, { color: c.mist }]}>{term.academicYear}</Text>
                        </View>
                        {term.averagePct != null ? (
                          <Text style={[s.termPct, { color: c.ink }]}>{term.averagePct}%</Text>
                        ) : null}
                      </Pressable>
                    ))}
                  </View>
                </>
              ) : null}

              {results?.recent?.length > 0 ? (
                <>
                  <Text style={[s.sectionLabel, { color: c.ink }]}>{t("results.recent")}</Text>
                  <View style={[s.list, { backgroundColor: c.card }]}>
                    {results.recent.map((r: any, i: number) => (
                      <Row
                        key={r.id}
                        icon={<BarChart3 size={18} color={c.accent} />}
                        label={r.examTitle}
                        sub={`${r.subject} · ${fmt.shortDate(r.date)}`}
                        value={
                          r.percentage != null
                            ? `${r.percentage}%`
                            : r.score != null && r.maxScore != null
                              ? `${r.score}/${r.maxScore}`
                              : r.grade || undefined
                        }
                        last={i === results.recent.length - 1}
                      />
                    ))}
                  </View>
                </>
              ) : null}
            </>
          ) : (
            <StateMessage
              icon={<Award size={18} color="#fff" />}
              title={t("results.emptyTitle")}
              message={t("results.emptyBody")}
            />
          )}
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
  flex1: { flex: 1, minWidth: 0 },

  banner: {
    borderRadius: radius.card,
    paddingVertical: 20,
    paddingHorizontal: 24,
    marginBottom: 16,
    overflow: "hidden",
  },
  badgeRow: { flexDirection: "row", alignItems: "center", gap: 8, marginBottom: 12, flexWrap: "wrap" },
  badgePill: { paddingVertical: 4, paddingHorizontal: 8, borderRadius: radius.chip },
  badgeViewOnly: { flexDirection: "row", alignItems: "center", gap: 4 },
  badgePillText: { fontFamily: font.semibold, fontSize: 12, lineHeight: 14, color: "#fff" },
  bannerTitle: { fontFamily: font.semibold, fontSize: 20, lineHeight: 30, color: "#fff" },
  bannerSub: { fontFamily: font.regular, fontSize: 12, lineHeight: 18, marginTop: 4, marginBottom: 16 },
  bannerCta: {
    flexDirection: "row",
    alignItems: "center",
    alignSelf: "flex-start",
    gap: 8,
    paddingVertical: 12,
    paddingHorizontal: 20,
    borderRadius: radius.input,
  },
  bannerCtaText: { fontFamily: font.semibold, fontSize: 14, lineHeight: 21, color: "#fff" },

  sectionLabel: { fontFamily: font.semibold, fontSize: 16, lineHeight: 24, marginTop: 20, marginBottom: 12 },
  list: { borderRadius: radius.card, overflow: "hidden", marginBottom: 16 },
  termCard: { borderRadius: radius.card, marginBottom: 12 },
  termRow: { flexDirection: "row", alignItems: "center", gap: 16, paddingVertical: 12, paddingHorizontal: 16 },
  termBadge: {
    width: 54,
    height: 54,
    borderRadius: radius.chip,
    alignItems: "center",
    justifyContent: "center",
  },
  termBadgeNum: { fontFamily: font.semibold, fontSize: 18, lineHeight: 20 },
  termBadgeSmall: { fontFamily: font.semibold, fontSize: 8, letterSpacing: 0.3, marginTop: 3, opacity: 0.8 },
  termName: { fontFamily: font.semibold, fontSize: 16, lineHeight: 24 },
  termMeta: { fontFamily: font.regular, fontSize: 12, lineHeight: 14, marginTop: 4 },
  termPct: { fontFamily: font.semibold, fontSize: 18 },
});
