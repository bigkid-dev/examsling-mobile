/**
 * Ported from renderOfficialDesktopReportCard(): the school's released report
 * card, read-only.
 *
 * The web version scaled a fixed 760px "paper" layout to fit the phone. A
 * native screen cannot scale a DOM node, so the marks table scrolls
 * horizontally inside its own container instead -- the columns keep their real
 * widths and stay readable rather than being squeezed.
 */
import { router, useLocalSearchParams } from "expo-router";
import { Award, Lock } from "lucide-react-native";
import { useMemo } from "react";
import { ScrollView, StyleSheet, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import { Body, Header, StateMessage } from "@/components/ui";
import { useI18n } from "@/i18n";
import { useSession } from "@/lib/session";
import { useChildData } from "@/lib/child-data";
import { selectOfficialReportCard } from "@/lib/store";
import { font, radius, useTheme } from "@/theme";

const SUBJECT_COL = 148;
const SCORE_COL = 62;

export default function OfficialReportScreen() {
  const { termId } = useLocalSearchParams<{ termId?: string }>();
  const { t } = useI18n();
  const { c } = useTheme();
  const { child } = useSession();
  const { resultsVisible } = useChildData();

  const report = useMemo(
    () => selectOfficialReportCard(child?.id ?? 0, termId),
    [child?.id, termId]
  );

  // Gated before hasReport, so an already-cached card cannot slip through
  // while the school has results switched off.
  if (!resultsVisible || !report.hasReport) {
    return (
      <SafeAreaView style={[s.fill, { backgroundColor: c.paper }]} edges={["top"]}>
        <Header
          title={t("results.officialTitle")}
          onBack={() => router.back()}
          backLabel={t("common.close")}
        />
        <Body>
          <StateMessage
            icon={<Award size={18} color="#fff" />}
            title={t(resultsVisible ? "results.emptyTitle" : "results.offTitle")}
            message={t(resultsVisible ? "results.emptyBody" : "results.offBody")}
          />
        </Body>
      </SafeAreaView>
    );
  }

  const { header, student, columns, subjects, affective, psychomotor, remarks } = report;

  return (
    <SafeAreaView style={[s.fill, { backgroundColor: c.paper }]} edges={["top"]}>
      <ScrollView contentContainerStyle={s.scroll}>
        <Header
          title={header.title}
          subtitle={`${header.term} · ${header.academicYear}`}
          onBack={() => router.back()}
          backLabel={t("common.close")}
          right={
            <View style={[s.viewOnly, { backgroundColor: c.chip }]}>
              <Lock size={12} color={c.mist} />
              <Text style={[s.viewOnlyText, { color: c.mist }]}>
                {t("results.viewOnly").toUpperCase()}
              </Text>
            </View>
          }
        />
        <Body>
          {/* School identity */}
          <View style={[s.paper, { backgroundColor: c.card }]}>
            <Text style={[s.schoolName, { color: c.ink }]}>{header.schoolName}</Text>
            {header.address ? (
              <Text style={[s.schoolMeta, { color: c.mist }]}>{header.address}</Text>
            ) : null}
            {header.motto ? (
              <Text style={[s.motto, { color: c.accent }]}>{header.motto}</Text>
            ) : null}

            <View style={[s.idGrid, { borderTopColor: c.lineSoft }]}>
              <Field label={t("fees.student")} value={student.name} />
              <Field label={t("fees.class")} value={`${student.className}${student.arm ? ` (${student.arm})` : ""}`} />
              {student.examNumber ? <Field label="Exam no." value={student.examNumber} /> : null}
              {student.overallPosition ? (
                <Field
                  label="Position"
                  value={
                    student.classSize
                      ? `${student.overallPosition} of ${student.classSize}`
                      : student.overallPosition
                  }
                />
              ) : null}
              {student.termPercentage != null ? (
                <Field label="Average" value={`${student.termPercentage}%`} />
              ) : null}
              {student.grade ? <Field label="Grade" value={student.grade} /> : null}
              {student.daysPresent != null && student.daysOpened != null ? (
                <Field label={t("home.attendance")} value={`${student.daysPresent}/${student.daysOpened}`} />
              ) : null}
              {student.nextTermBegins ? (
                <Field label="Next term" value={student.nextTermBegins} />
              ) : null}
            </View>
          </View>

          {/* Marks. Horizontal scroll keeps real column widths -- squeezing a
              school's mark columns to fit 375px makes them unreadable. */}
          <Text style={[s.sectionLabel, { color: c.ink }]}>{t("results.latest")}</Text>
          <View style={[s.paper, s.tableWrap, { backgroundColor: c.card }]}>
            <ScrollView horizontal showsHorizontalScrollIndicator>
              <View>
                <View style={[s.tr, s.thead, { borderBottomColor: c.line }]}>
                  <Text style={[s.th, s.subjectCell, { color: c.mist }]}>Subject</Text>
                  {columns.map((col) => (
                    <Text key={col.id} style={[s.th, s.scoreCell, { color: c.mist }]} numberOfLines={2}>
                      {col.name}
                      {col.maxMark ? `\n/${col.maxMark}` : ""}
                    </Text>
                  ))}
                  <Text style={[s.th, s.scoreCell, { color: c.mist }]}>Total</Text>
                  <Text style={[s.th, s.scoreCell, { color: c.mist }]}>%</Text>
                  <Text style={[s.th, s.scoreCell, { color: c.mist }]}>Grade</Text>
                </View>

                {subjects.map((sub, i) => (
                  <View
                    key={sub.subject}
                    style={[
                      s.tr,
                      {
                        borderBottomColor: c.lineSoft,
                        borderBottomWidth: i === subjects.length - 1 ? 0 : 1,
                      },
                    ]}
                  >
                    <Text style={[s.td, s.subjectCell, s.subjectText, { color: c.ink }]} numberOfLines={2}>
                      {sub.subject}
                    </Text>
                    {columns.map((col) => (
                      <Text key={col.id} style={[s.td, s.scoreCell, { color: c.slate }]}>
                        {sub.scores?.[col.id] ?? "—"}
                      </Text>
                    ))}
                    <Text style={[s.td, s.scoreCell, s.strong, { color: c.ink }]}>{sub.total}</Text>
                    <Text style={[s.td, s.scoreCell, { color: c.slate }]}>{sub.percentage}%</Text>
                    <Text style={[s.td, s.scoreCell, s.strong, { color: c.accent }]}>{sub.grade}</Text>
                  </View>
                ))}
              </View>
            </ScrollView>
          </View>

          {affective.length > 0 ? (
            <RatingBlock title="Behaviour" rows={affective.map((a) => ({ label: a.trait, rating: a.rating }))} />
          ) : null}
          {psychomotor.length > 0 ? (
            <RatingBlock title="Skills" rows={psychomotor.map((p) => ({ label: p.skill, rating: p.rating }))} />
          ) : null}

          {remarks.teacher || remarks.principal ? (
            <View style={[s.paper, { backgroundColor: c.card }]}>
              {remarks.teacher ? (
                <>
                  <Text style={[s.remarkK, { color: c.mist }]}>Class teacher</Text>
                  <Text style={[s.remarkV, { color: c.slate }]}>{remarks.teacher}</Text>
                </>
              ) : null}
              {remarks.principal ? (
                <>
                  <Text style={[s.remarkK, { color: c.mist, marginTop: 12 }]}>Principal</Text>
                  <Text style={[s.remarkV, { color: c.slate }]}>{remarks.principal}</Text>
                </>
              ) : null}
            </View>
          ) : null}
        </Body>
      </ScrollView>
    </SafeAreaView>
  );
}

function Field({ label, value }: { label: string; value: string }) {
  const { c } = useTheme();
  return (
    <View style={s.field}>
      <Text style={[s.fieldK, { color: c.mist }]}>{label}</Text>
      <Text style={[s.fieldV, { color: c.ink }]}>{value}</Text>
    </View>
  );
}

function RatingBlock({ title, rows }: { title: string; rows: { label: string; rating: number }[] }) {
  const { c } = useTheme();
  return (
    <>
      <Text style={[s.sectionLabel, { color: c.ink }]}>{title}</Text>
      <View style={[s.paper, { backgroundColor: c.card }]}>
        {rows.map((r, i) => (
          <View
            key={r.label}
            style={[
              s.ratingRow,
              { borderBottomColor: c.lineSoft, borderBottomWidth: i === rows.length - 1 ? 0 : 1 },
            ]}
          >
            <Text style={[s.ratingLabel, { color: c.slate }]}>{r.label}</Text>
            <View style={s.dots}>
              {[1, 2, 3, 4, 5].map((n) => (
                <View
                  key={n}
                  style={[s.dot, { backgroundColor: n <= r.rating ? c.accent : c.lineSoft }]}
                />
              ))}
            </View>
          </View>
        ))}
      </View>
    </>
  );
}

const s = StyleSheet.create({
  fill: { flex: 1 },
  scroll: { flexGrow: 1, paddingBottom: 24 },
  viewOnly: { flexDirection: "row", alignItems: "center", gap: 4, paddingVertical: 4, paddingHorizontal: 8, borderRadius: radius.chip },
  viewOnlyText: { fontFamily: font.semibold, fontSize: 10 },

  paper: { borderRadius: radius.card, padding: 16, marginBottom: 12 },
  tableWrap: { paddingHorizontal: 0, paddingVertical: 8 },
  schoolName: { fontFamily: font.semibold, fontSize: 18, lineHeight: 26, textAlign: "center" },
  schoolMeta: { fontFamily: font.regular, fontSize: 12, lineHeight: 17, textAlign: "center", marginTop: 2 },
  motto: { fontFamily: font.semibold, fontSize: 12, textAlign: "center", marginTop: 6 },

  idGrid: { flexDirection: "row", flexWrap: "wrap", marginTop: 14, paddingTop: 14, borderTopWidth: 1 },
  field: { width: "50%", paddingVertical: 5, paddingRight: 8 },
  fieldK: { fontFamily: font.regular, fontSize: 11, lineHeight: 14 },
  fieldV: { fontFamily: font.semibold, fontSize: 14, lineHeight: 20, marginTop: 1 },

  sectionLabel: { fontFamily: font.semibold, fontSize: 16, lineHeight: 24, marginTop: 8, marginBottom: 12 },

  tr: { flexDirection: "row", alignItems: "center", paddingHorizontal: 12 },
  thead: { borderBottomWidth: 1, paddingBottom: 8, marginBottom: 4 },
  th: { fontFamily: font.semibold, fontSize: 10, lineHeight: 13, textAlign: "center" },
  td: { fontFamily: font.regular, fontSize: 13, lineHeight: 18, textAlign: "center", paddingVertical: 10 },
  strong: { fontFamily: font.semibold },
  subjectCell: { width: SUBJECT_COL, textAlign: "left" },
  subjectText: { fontFamily: font.semibold, fontSize: 13 },
  scoreCell: { width: SCORE_COL },

  ratingRow: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", paddingVertical: 10 },
  ratingLabel: { fontFamily: font.regular, fontSize: 14, flex: 1 },
  dots: { flexDirection: "row", gap: 5 },
  dot: { width: 8, height: 8, borderRadius: 4 },

  remarkK: { fontFamily: font.regular, fontSize: 11 },
  remarkV: { fontFamily: font.regular, fontSize: 14, lineHeight: 21, marginTop: 2 },
});
