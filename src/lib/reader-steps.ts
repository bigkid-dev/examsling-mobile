/**
 * A lesson note is an ordered run of reading chunks and inline quizzes
 * (NoteBlock[]). The reader flattens that into one linear list of steps -- one
 * per reading chunk, one per quiz question -- so "next/back" is a single index
 * instead of a nested one. Lifted out of App.tsx unchanged so the notes list
 * and the reader compute progress the same way.
 */
export type ReaderStep =
  | { kind: "note"; html: string }
  | {
      kind: "quiz";
      block: number;
      question: number;
      text: string;
      options: string[];
      correctAnswer: number;
    };

export function computeReaderSteps(blocks: any[]): ReaderStep[] {
  const steps: ReaderStep[] = [];
  (blocks || []).forEach((b, bi) => {
    if (b.type === "note") {
      if (b.html && String(b.html).replace(/<[^>]*>/g, "").trim()) {
        steps.push({ kind: "note", html: b.html });
      }
    } else if (b.type === "quiz" && Array.isArray(b.questions)) {
      b.questions.forEach((q: any, qi: number) => {
        steps.push({
          kind: "quiz",
          block: bi,
          question: qi,
          text: q.text,
          options: q.options || [],
          correctAnswer: q.correctAnswer,
        });
      });
    }
  });
  return steps;
}
