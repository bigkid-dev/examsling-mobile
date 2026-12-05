/**
 * Ported from renderNoteReader(): chunked reading with inline quizzes and
 * instant feedback. One step per reading chunk and one per question, so
 * next/back is a single index.
 *
 * The web rendered each chunk with dangerouslySetInnerHTML; here NotePreview
 * composes native text from the same stored html, so desktop- and phone-
 * authored notes read identically.
 */
import { router, useLocalSearchParams } from "expo-router";
import { ArrowLeft, ArrowRight, Check, CheckCircle2, X } from "lucide-react-native";
import { useMemo, useState } from "react";
import { Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import { NotePreview } from "@/components/note-preview";
import { Body, Header, PrimaryButton, StateMessage } from "@/components/ui";
import { useI18n } from "@/i18n";
import { parentApi } from "@/lib/api";
import { useChildData } from "@/lib/child-data";
import { computeReaderSteps } from "@/lib/reader-steps";
import { useSession } from "@/lib/session";
import type { QuizResultEntry } from "@/lib/store";
import { font, radius, useTheme } from "@/theme";

export default function NoteReaderScreen() {
  const { id } = useLocalSearchParams<{ id?: string }>();
  const { t } = useI18n();
  const { c } = useTheme();
  const { child } = useSession();
  const { notes: notesData } = useChildData();

  const note = (notesData?.notes || []).find((n: any) => String(n.id) === String(id));
  const steps = useMemo(() => computeReaderSteps(note?.blocks || []), [note]);

  // Resume where the student left off, clamped in case the note was edited
  // to be shorter since they last read it.
  const [index, setIndex] = useState(() =>
    Math.min(note?.progress?.sectionIndex ?? 0, Math.max(0, steps.length - 1))
  );
  const [picked, setPicked] = useState<number | null>(null);
  const [revealed, setRevealed] = useState(false);

  if (!note || steps.length === 0) {
    return (
      <SafeAreaView style={[s.fill, { backgroundColor: c.paper }]} edges={["top"]}>
        <Header title={t("notes.title")} onBack={() => router.back()} backLabel={t("common.close")} />
        <Body>
          <StateMessage title={t("notes.emptyTitle")} message={t("notes.emptyBody")} />
        </Body>
      </SafeAreaView>
    );
  }

  const step = steps[index];
  const atEnd = index >= steps.length - 1;
  const pct = Math.round(((index + 1) / steps.length) * 100);

  /**
   * Progress is saved locally and queued for sync. The quiz entry shape is
   * QuizResultEntry {block, question, selected, correct} -- it is what
   * report_note_progress sends to the school, so a teacher's progress report
   * depends on these exact fields.
   */
  function persist(nextIndex: number, completed: boolean, quiz?: QuizResultEntry) {
    if (!child) return;
    const prev = parentApi.noteProgress({ studentId: child.id, materialId: note.id });
    // Re-answering a question replaces its entry rather than appending a
    // second one for the same (block, question).
    const quizResults = quiz
      ? [
          ...(prev.quizResults ?? []).filter(
            (r) => !(r.block === quiz.block && r.question === quiz.question)
          ),
          quiz,
        ]
      : (prev.quizResults ?? []);

    parentApi.saveNoteProgress({
      studentId: child.id,
      materialId: note.id,
      progress: {
        ...prev,
        sectionIndex: Math.max(prev.sectionIndex ?? 0, nextIndex),
        totalSections: steps.length,
        completed: completed || Boolean(prev.completed),
        quizResults,
      },
    });
  }

  function advance() {
    if (atEnd) {
      persist(steps.length, true);
      router.back();
      return;
    }
    const next = index + 1;
    persist(next, false);
    setIndex(next);
    setPicked(null);
    setRevealed(false);
  }

  function back() {
    if (index === 0) {
      router.back();
      return;
    }
    setIndex(index - 1);
    setPicked(null);
    setRevealed(false);
  }

  function choose(i: number) {
    if (revealed) return;
    setPicked(i);
    setRevealed(true);
    if (step.kind === "quiz") {
      persist(index, false, {
        block: step.block,
        question: step.question,
        selected: i,
        correct: i === step.correctAnswer,
      });
    }
  }

  return (
    <SafeAreaView style={[s.fill, { backgroundColor: c.paper }]} edges={["top"]}>
      <Header
        title={note.title}
        subtitle={`${note.subject} · ${index + 1}/${steps.length}`}
        onBack={back}
        backLabel={t("common.close")}
      />
      <View style={[s.progress, { backgroundColor: c.lineSoft }]}>
        <View style={[s.progressFill, { backgroundColor: c.accent, width: `${pct}%` }]} />
      </View>

      <ScrollView contentContainerStyle={s.scroll}>
        <Body>
          {step.kind === "note" ? (
            <View style={[s.chunk, { backgroundColor: c.card }]}>
              <NotePreview html={step.html} />
            </View>
          ) : (
            <View style={[s.chunk, { backgroundColor: c.card }]}>
              <Text style={[s.qKicker, { color: c.accent }]}>{t("notes.quizTitle")}</Text>
              <Text style={[s.qText, { color: c.ink }]}>{step.text}</Text>
              {step.options.map((opt, i) => {
                const isCorrect = i === step.correctAnswer;
                const isPicked = picked === i;
                // After answering, the right answer is always shown -- the
                // point is to learn it, not just to be marked wrong.
                const bg = !revealed
                  ? c.card
                  : isCorrect
                    ? c.successSoft
                    : isPicked
                      ? c.dangerSoft
                      : c.card;
                const border = !revealed
                  ? c.line
                  : isCorrect
                    ? c.success
                    : isPicked
                      ? c.danger
                      : c.line;
                return (
                  <Pressable
                    key={i}
                    onPress={() => choose(i)}
                    disabled={revealed}
                    accessibilityRole="radio"
                    accessibilityState={{ checked: isPicked, disabled: revealed }}
                    style={[s.option, { backgroundColor: bg, borderColor: border }]}
                  >
                    <Text style={[s.optionText, { color: c.ink }]}>{opt}</Text>
                    {revealed && isCorrect ? <Check size={16} color={c.success} /> : null}
                    {revealed && isPicked && !isCorrect ? <X size={16} color={c.danger} /> : null}
                  </Pressable>
                );
              })}
              {revealed ? (
                <Text
                  style={[
                    s.feedback,
                    { color: picked === step.correctAnswer ? c.success : c.warn },
                  ]}
                >
                  {picked === step.correctAnswer
                    ? t("notes.quizCorrect")
                    : // The wrong-answer string names the right one, so the
                      // student learns it rather than only being marked wrong.
                      t("notes.quizWrong", {
                        answer: step.options[step.correctAnswer] ?? "",
                      })}
                </Text>
              ) : null}
            </View>
          )}
        </Body>
      </ScrollView>

      <View style={[s.footer, { backgroundColor: c.paper, borderTopColor: c.lineSoft }]}>
        <Pressable
          onPress={back}
          accessibilityRole="button"
          accessibilityLabel={t("notes.back")}
          style={[s.navBtn, { borderColor: c.line }]}
        >
          <ArrowLeft size={18} color={c.ink} />
        </Pressable>
        <View style={s.footerMain}>
          <PrimaryButton
            label={atEnd ? t("notes.finishDone") : t("notes.next")}
            // A quiz step must be answered before the next section opens.
            disabled={step.kind === "quiz" && !revealed}
            onPress={advance}
          />
        </View>
      </View>
    </SafeAreaView>
  );
}

const s = StyleSheet.create({
  fill: { flex: 1 },
  scroll: { flexGrow: 1, paddingBottom: 16 },
  progress: { height: 4, marginHorizontal: 24, borderRadius: 4, overflow: "hidden" },
  progressFill: { height: "100%", borderRadius: 4 },
  chunk: { borderRadius: radius.card, padding: 16 },
  qKicker: { fontFamily: font.semibold, fontSize: 12, marginBottom: 6 },
  qText: { fontFamily: font.semibold, fontSize: 17, lineHeight: 25, marginBottom: 14 },
  option: {
    borderWidth: 1,
    borderRadius: radius.input,
    paddingVertical: 14,
    paddingHorizontal: 14,
    marginBottom: 8,
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
  },
  optionText: { fontFamily: font.regular, fontSize: 15, lineHeight: 21, flex: 1 },
  feedback: { fontFamily: font.semibold, fontSize: 13, marginTop: 4 },
  footer: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    paddingHorizontal: 24,
    paddingTop: 12,
    paddingBottom: 20,
    borderTopWidth: 1,
  },
  navBtn: { width: 56, height: 56, borderRadius: radius.card, borderWidth: 1, alignItems: "center", justifyContent: "center" },
  footerMain: { flex: 1 },
});
