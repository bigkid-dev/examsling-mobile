/**
 * Composes a lesson note as the same ordered run of blocks the desktop's note
 * editor produces: reading sections and inline quizzes, in the order a student
 * meets them. The output is NoteBlock[] -- identical to the desktop shape on
 * purpose, so a note written on a phone and one written on the desktop are the
 * same artefact.
 *
 * This replaces parent-app's contentEditable + document.execCommand editor,
 * neither of which exists in React Native. Instead of the browser mutating a
 * DOM selection, the toolbar edits the text at the TextInput's own selection
 * offsets (see toggleMarkAtSelection) and converts to the reader's tag
 * vocabulary on save. The teacher sees compact markers (**bold**) plus a live
 * preview of the rendered result, rather than a WYSIWYG surface.
 */
import {
  Bold,
  Check,
  ChevronDown,
  ChevronUp,
  FileText,
  Heading2,
  Heading3,
  HelpCircle,
  Italic,
  List,
  ListOrdered,
  Pilcrow,
  Plus,
  Strikethrough,
  Trash2,
  Underline,
} from "lucide-react-native";
import React, { useCallback, useMemo, useRef, useState } from "react";
import { Pressable, StyleSheet, Text, TextInput, View, type TextInputInstance } from "react-native";

import {
  applyLineKind,
  htmlHasText,
  htmlToMarkup,
  markupToHtml,
  parseLine,
  renumberOrderedLists,
  toggleMarkAtSelection,
  type BlockKind,
  type InlineMark,
} from "@/lib/note-markup";
import { font, radius, useTheme } from "@/theme";
import { NotePreview } from "./note-preview";

export interface QuizQuestion {
  text: string;
  options: string[];
  correctAnswer: number;
}

export type NoteBlock =
  | { type: "note"; html: string }
  | { type: "quiz"; questions: QuizQuestion[] };

export function emptyQuestion(): QuizQuestion {
  return { text: "", options: ["", "", "", ""], correctAnswer: 0 };
}

/** Strips blocks a student could land on with nothing to read or answer. */
export function compactBlocks(blocks: NoteBlock[]): NoteBlock[] {
  const out: NoteBlock[] = [];
  for (const b of blocks) {
    if (b.type === "note") {
      if (htmlHasText(b.html)) out.push(b);
    } else {
      const questions = b.questions.filter(
        (q) => q.text.trim() && q.options.filter((o) => o.trim()).length >= 2
      );
      if (questions.length > 0) out.push({ type: "quiz", questions });
    }
  }
  return out;
}

export type EditorLabels = {
  section: string;
  quiz: string;
  quizHint: string;
  addSection: string;
  addQuiz: string;
  addQuestion: string;
  question: string;
  questionPlaceholder: string;
  optionPlaceholder: string;
  correctHint: string;
  remove: string;
  bodyPlaceholder: string;
  preview: string;
};

/* ------------------------------------------------------------------ toolbar */

const BLOCK_BUTTONS: { kind: BlockKind; Icon: typeof Pilcrow; label: string }[] = [
  { kind: "p", Icon: Pilcrow, label: "Normal text" },
  { kind: "h2", Icon: Heading2, label: "Heading" },
  { kind: "h3", Icon: Heading3, label: "Subheading" },
  { kind: "ul", Icon: List, label: "Bulleted list" },
  { kind: "ol", Icon: ListOrdered, label: "Numbered list" },
];

const MARK_BUTTONS: { mark: InlineMark; Icon: typeof Bold; label: string }[] = [
  { mark: "bold", Icon: Bold, label: "Bold" },
  { mark: "italic", Icon: Italic, label: "Italic" },
  { mark: "underline", Icon: Underline, label: "Underline" },
  { mark: "strike", Icon: Strikethrough, label: "Strikethrough" },
];

/**
 * One reading section: a multiline TextInput over the markup, with the
 * block-kind row acting on the caret's line and the mark row on its selection.
 */
function SectionEditor({
  html,
  onChangeHtml,
  labels,
}: {
  html: string;
  onChangeHtml: (html: string) => void;
  labels: EditorLabels;
}) {
  const { c } = useTheme();
  const inputRef = useRef<TextInputInstance>(null);

  // The markup is derived from the incoming html once, then owned locally --
  // re-deriving on every keystroke would fight the caret.
  const [markup, setMarkup] = useState(() => htmlToMarkup(html));
  const [sel, setSel] = useState({ start: 0, end: 0 });
  const [showPreview, setShowPreview] = useState(false);

  const push = useCallback(
    (next: string, nextSel?: { start: number; end: number }) => {
      setMarkup(next);
      if (nextSel) {
        setSel(nextSel);
        // Imperative, not a controlled `selection` prop: that prop would have
        // to be cleared again on the following keystroke or it pins the caret
        // in place. RN 0.88 exposes setSelection on the input instance.
        requestAnimationFrame(() => inputRef.current?.setSelection(nextSel.start, nextSel.end));
      }
      onChangeHtml(markupToHtml(next));
    },
    [onChangeHtml]
  );

  /** Which line the caret sits on, as [lineStart, lineEnd] offsets. */
  const caretLine = useMemo(() => {
    const start = markup.lastIndexOf("\n", Math.max(0, sel.start - 1)) + 1;
    const nl = markup.indexOf("\n", sel.start);
    const end = nl === -1 ? markup.length : nl;
    return { start, end, text: markup.slice(start, end) };
  }, [markup, sel.start]);

  const activeKind = parseLine(caretLine.text).kind;

  function setKind(kind: BlockKind) {
    // Toggling the active kind returns the line to a plain paragraph, the
    // same way the web toolbar's formatBlock buttons behaved.
    const target: BlockKind = kind === activeKind && kind !== "p" ? "p" : kind;
    // Position within an ordered list determines its visible number.
    const index =
      markup.slice(0, caretLine.start).split("\n").filter((l) => /^\d+\.\s/.test(l)).length + 1;
    const replaced = applyLineKind(caretLine.text, target, index);
    const next = renumberOrderedLists(
      markup.slice(0, caretLine.start) + replaced + markup.slice(caretLine.end)
    );
    const delta = replaced.length - caretLine.text.length;
    push(next, { start: Math.max(caretLine.start, sel.start + delta), end: Math.max(caretLine.start, sel.end + delta) });
  }

  function setMark(mark: InlineMark) {
    const r = toggleMarkAtSelection(markup, sel.start, sel.end, mark);
    push(r.text, r.selection);
    // Keep the keyboard up; the teacher is mid-sentence.
    inputRef.current?.focus();
  }

  return (
    <View style={s.sectionBody}>
      <View style={[s.toolbar, { borderColor: c.line, backgroundColor: c.paper }]}>
        <View style={s.toolRow}>
          {BLOCK_BUTTONS.map(({ kind, Icon, label }) => {
            const on = kind === activeKind;
            return (
              <Pressable
                key={kind}
                onPress={() => setKind(kind)}
                accessibilityRole="button"
                accessibilityLabel={label}
                accessibilityState={{ selected: on }}
                style={[s.toolBtn, on ? { backgroundColor: c.accentSoft } : null]}
              >
                <Icon size={17} color={on ? c.accent : c.slate} />
              </Pressable>
            );
          })}
        </View>
        <View style={[s.toolDivider, { backgroundColor: c.line }]} />
        <View style={s.toolRow}>
          {MARK_BUTTONS.map(({ mark, Icon, label }) => (
            <Pressable
              key={mark}
              onPress={() => setMark(mark)}
              accessibilityRole="button"
              accessibilityLabel={label}
              style={s.toolBtn}
            >
              <Icon size={17} color={c.slate} />
            </Pressable>
          ))}
        </View>
      </View>

      <TextInput
        ref={inputRef}
        style={[s.input, { color: c.ink, borderColor: c.line, backgroundColor: c.card }]}
        value={markup}
        onChangeText={(v) => push(v)}
        onSelectionChange={(e) => setSel(e.nativeEvent.selection)}
        multiline
        textAlignVertical="top"
        placeholder={labels.bodyPlaceholder}
        placeholderTextColor={c.mist}
        accessibilityLabel={labels.bodyPlaceholder}
      />

      <Pressable
        onPress={() => setShowPreview((v) => !v)}
        accessibilityRole="button"
        accessibilityState={{ expanded: showPreview }}
        style={s.previewToggle}
      >
        {showPreview ? (
          <ChevronUp size={14} color={c.accent} />
        ) : (
          <ChevronDown size={14} color={c.accent} />
        )}
        <Text style={[s.previewToggleText, { color: c.accent }]}>{labels.preview}</Text>
      </Pressable>
      {showPreview ? (
        <View style={[s.preview, { borderColor: c.line, backgroundColor: c.card }]}>
          <NotePreview html={markupToHtml(markup)} />
        </View>
      ) : null}
    </View>
  );
}

/* --------------------------------------------------------------- quiz block */

function QuizEditor({
  questions,
  onChange,
  labels,
}: {
  questions: QuizQuestion[];
  onChange: (q: QuizQuestion[]) => void;
  labels: EditorLabels;
}) {
  const { c } = useTheme();

  const setQ = (i: number, patch: Partial<QuizQuestion>) =>
    onChange(questions.map((q, k) => (k === i ? { ...q, ...patch } : q)));

  return (
    <View style={s.sectionBody}>
      <Text style={[s.hint, { color: c.mist }]}>{labels.quizHint}</Text>

      {questions.map((q, qi) => (
        <View key={qi} style={[s.question, { borderColor: c.line }]}>
          <View style={s.questionHead}>
            <Text style={[s.questionNo, { color: c.mist }]}>
              {labels.question} {qi + 1}
            </Text>
            {questions.length > 1 ? (
              <Pressable
                onPress={() => onChange(questions.filter((_, k) => k !== qi))}
                accessibilityRole="button"
                accessibilityLabel={labels.remove}
                hitSlop={8}
              >
                <Trash2 size={15} color={c.danger} />
              </Pressable>
            ) : null}
          </View>

          <TextInput
            style={[s.qInput, { color: c.ink, borderColor: c.line, backgroundColor: c.card }]}
            value={q.text}
            onChangeText={(text) => setQ(qi, { text })}
            placeholder={labels.questionPlaceholder}
            placeholderTextColor={c.mist}
            multiline
          />

          {q.options.map((opt, oi) => {
            const correct = q.correctAnswer === oi;
            return (
              <View key={oi} style={s.optionRow}>
                {/* Tapping the circle marks the right answer -- the whole row
                    would be ambiguous while the text field is also tappable. */}
                <Pressable
                  onPress={() => setQ(qi, { correctAnswer: oi })}
                  accessibilityRole="radio"
                  accessibilityState={{ checked: correct }}
                  accessibilityLabel={`${labels.correctHint} ${oi + 1}`}
                  hitSlop={6}
                  style={[
                    s.optionMark,
                    { borderColor: correct ? c.accent : c.line },
                    correct ? { backgroundColor: c.accent } : null,
                  ]}
                >
                  {correct ? <Check size={13} strokeWidth={3} color="#fff" /> : null}
                </Pressable>
                <TextInput
                  style={[s.optInput, { color: c.ink, borderColor: c.line, backgroundColor: c.card }]}
                  value={opt}
                  onChangeText={(v) =>
                    setQ(qi, { options: q.options.map((o, k) => (k === oi ? v : o)) })
                  }
                  placeholder={`${labels.optionPlaceholder} ${oi + 1}`}
                  placeholderTextColor={c.mist}
                />
              </View>
            );
          })}
          <Text style={[s.hint, { color: c.mist }]}>{labels.correctHint}</Text>
        </View>
      ))}

      <Pressable
        onPress={() => onChange([...questions, emptyQuestion()])}
        accessibilityRole="button"
        style={[s.addInline, { borderColor: c.line }]}
      >
        <Plus size={15} color={c.accent} />
        <Text style={[s.addInlineText, { color: c.accent }]}>{labels.addQuestion}</Text>
      </Pressable>
    </View>
  );
}

/* ------------------------------------------------------------------- editor */

export function NoteBlockEditor({
  blocks,
  onChange,
  labels,
}: {
  blocks: NoteBlock[];
  onChange: (blocks: NoteBlock[]) => void;
  labels: EditorLabels;
}) {
  const { c } = useTheme();

  const replace = (i: number, block: NoteBlock) =>
    onChange(blocks.map((b, k) => (k === i ? block : b)));
  const remove = (i: number) => onChange(blocks.filter((_, k) => k !== i));
  const move = (i: number, dir: -1 | 1) => {
    const j = i + dir;
    if (j < 0 || j >= blocks.length) return;
    const next = blocks.slice();
    [next[i], next[j]] = [next[j], next[i]];
    onChange(next);
  };

  let sectionNo = 0;

  return (
    <View>
      {blocks.map((block, i) => {
        if (block.type === "note") sectionNo += 1;
        const heading = block.type === "note" ? `${labels.section} ${sectionNo}` : labels.quiz;

        return (
          <View key={i} style={[s.block, { backgroundColor: c.card, borderColor: c.line }]}>
            <View style={[s.blockHead, { borderBottomColor: c.lineSoft }]}>
              {block.type === "note" ? (
                <FileText size={14} color={c.accent} />
              ) : (
                <HelpCircle size={14} color={c.accent} />
              )}
              <Text style={[s.blockKind, { color: c.ink }]}>{heading}</Text>
              <View style={s.spacer} />
              {/* Order is the lesson's sequence, so reordering has to be
                  possible without deleting and retyping a block. */}
              <Pressable
                onPress={() => move(i, -1)}
                disabled={i === 0}
                accessibilityRole="button"
                accessibilityLabel="Move up"
                hitSlop={8}
                style={[s.headBtn, i === 0 ? s.disabled : null]}
              >
                <ChevronUp size={16} color={c.slate} />
              </Pressable>
              <Pressable
                onPress={() => move(i, 1)}
                disabled={i === blocks.length - 1}
                accessibilityRole="button"
                accessibilityLabel="Move down"
                hitSlop={8}
                style={[s.headBtn, i === blocks.length - 1 ? s.disabled : null]}
              >
                <ChevronDown size={16} color={c.slate} />
              </Pressable>
              <Pressable
                onPress={() => remove(i)}
                accessibilityRole="button"
                accessibilityLabel={labels.remove}
                hitSlop={8}
                style={s.headBtn}
              >
                <Trash2 size={16} color={c.danger} />
              </Pressable>
            </View>

            {block.type === "note" ? (
              <SectionEditor
                // Identity is the block's position: remounting on every edit
                // would drop the caret, so the key must not include content.
                html={block.html}
                onChangeHtml={(html) => replace(i, { type: "note", html })}
                labels={labels}
              />
            ) : (
              <QuizEditor
                questions={block.questions}
                onChange={(questions) => replace(i, { type: "quiz", questions })}
                labels={labels}
              />
            )}
          </View>
        );
      })}

      <View style={s.addRow}>
        <Pressable
          onPress={() => onChange([...blocks, { type: "note", html: "" }])}
          accessibilityRole="button"
          style={[s.addBtn, { borderColor: c.line, backgroundColor: c.card }]}
        >
          <Plus size={16} color={c.accent} />
          <Text style={[s.addBtnText, { color: c.accent }]}>{labels.addSection}</Text>
        </Pressable>
        <Pressable
          onPress={() => onChange([...blocks, { type: "quiz", questions: [emptyQuestion()] }])}
          accessibilityRole="button"
          style={[s.addBtn, { borderColor: c.line, backgroundColor: c.card }]}
        >
          <Plus size={16} color={c.accent} />
          <Text style={[s.addBtnText, { color: c.accent }]}>{labels.addQuiz}</Text>
        </Pressable>
      </View>
    </View>
  );
}

const s = StyleSheet.create({
  block: { borderRadius: radius.card, borderWidth: 1, marginBottom: 12, overflow: "hidden" },
  blockHead: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderBottomWidth: 1,
  },
  blockKind: { fontFamily: font.semibold, fontSize: 13 },
  spacer: { flex: 1 },
  headBtn: { padding: 2 },
  disabled: { opacity: 0.3 },

  sectionBody: { padding: 14, gap: 10 },

  toolbar: { borderWidth: 1, borderRadius: radius.input, flexDirection: "row", alignItems: "center", padding: 4 },
  toolRow: { flexDirection: "row", alignItems: "center" },
  toolDivider: { width: 1, height: 20, marginHorizontal: 6 },
  toolBtn: { width: 34, height: 34, borderRadius: radius.chip, alignItems: "center", justifyContent: "center" },

  input: {
    borderWidth: 1,
    borderRadius: radius.input,
    padding: 12,
    minHeight: 132,
    fontFamily: font.regular,
    fontSize: 15,
    lineHeight: 22,
  },

  previewToggle: { flexDirection: "row", alignItems: "center", gap: 6, alignSelf: "flex-start" },
  previewToggleText: { fontFamily: font.semibold, fontSize: 12 },
  preview: { borderWidth: 1, borderRadius: radius.input, padding: 12 },

  hint: { fontFamily: font.regular, fontSize: 12, lineHeight: 17 },

  question: { borderWidth: 1, borderRadius: radius.input, padding: 12, gap: 8 },
  questionHead: { flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
  questionNo: { fontFamily: font.semibold, fontSize: 12 },
  qInput: {
    borderWidth: 1,
    borderRadius: radius.chip,
    paddingHorizontal: 10,
    paddingVertical: 8,
    fontFamily: font.regular,
    fontSize: 14,
    minHeight: 44,
  },
  optionRow: { flexDirection: "row", alignItems: "center", gap: 8 },
  optionMark: { width: 22, height: 22, borderRadius: 11, borderWidth: 2, alignItems: "center", justifyContent: "center" },
  optInput: {
    flex: 1,
    borderWidth: 1,
    borderRadius: radius.chip,
    paddingHorizontal: 10,
    height: 40,
    fontFamily: font.regular,
    fontSize: 14,
  },

  addInline: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    borderWidth: 1,
    borderStyle: "dashed",
    borderRadius: radius.input,
    paddingVertical: 10,
  },
  addInlineText: { fontFamily: font.semibold, fontSize: 13 },

  addRow: { flexDirection: "row", gap: 10 },
  addBtn: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    borderWidth: 1,
    borderStyle: "dashed",
    borderRadius: radius.card,
    paddingVertical: 14,
  },
  addBtnText: { fontFamily: font.semibold, fontSize: 13 },
});
