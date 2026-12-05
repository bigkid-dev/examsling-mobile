/**
 * The HTML layer for lesson notes, with no DOM.
 *
 * parent-app/src/components/RichText.tsx edits a contentEditable surface with
 * document.execCommand and sanitizes with DOMParser. React Native has neither,
 * so notes are authored here as a small line-based markup and converted to the
 * SAME tag vocabulary the desktop writes and the student reader styles:
 *
 *     <h2> <h3> <p> <ul><li> <ol><li> <b> <i> <u> <s> <br>
 *
 * Keeping that vocabulary exact is the whole point: a note written on a phone
 * and one written on the desktop must be the same artefact, because
 * materials.service and the reader both consume NoteBlock[] unchanged.
 *
 * Markup, one block per line:
 *     ## Heading        -> <h2>
 *     ### Subheading    -> <h3>
 *     - item            -> <ul><li>
 *     1. item           -> <ol><li>
 *     anything else     -> <p>
 * Inline, within a line:
 *     **bold**  *italic*  __underline__  ~~strike~~
 */

export type BlockKind = "p" | "h2" | "h3" | "ul" | "ol";

export const INLINE_MARKS = {
  bold: "**",
  italic: "*",
  underline: "__",
  strike: "~~",
} as const;

export type InlineMark = keyof typeof INLINE_MARKS;

/* ------------------------------------------------------------------ escaping */

function escapeHtml(s: string): string {
  return s
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function unescapeHtml(s: string): string {
  return s
    .replace(/&nbsp;/g, " ")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&amp;/g, "&");
}

/* ------------------------------------------------------------ markup -> html */

/**
 * Inline marks, innermost-last so `**bold**` is not eaten by the italic rule.
 * Bold must run before italic because `**` starts with `*`.
 */
function inlineToHtml(text: string): string {
  let out = escapeHtml(text);
  out = out.replace(/\*\*([^*]+)\*\*/g, "<b>$1</b>");
  out = out.replace(/__([^_]+)__/g, "<u>$1</u>");
  out = out.replace(/~~([^~]+)~~/g, "<s>$1</s>");
  // Single * for italic, only when not part of a surviving ** pair.
  out = out.replace(/(^|[^*])\*([^*\n]+)\*(?!\*)/g, "$1<i>$2</i>");
  return out;
}

/** Classifies one markup line and strips its prefix. */
export function parseLine(line: string): { kind: BlockKind; text: string } {
  if (line.startsWith("### ")) return { kind: "h3", text: line.slice(4) };
  if (line.startsWith("## ")) return { kind: "h2", text: line.slice(3) };
  if (line.startsWith("- ")) return { kind: "ul", text: line.slice(2) };
  const ol = line.match(/^(\d+)\.\s(.*)$/);
  if (ol) return { kind: "ol", text: ol[2] };
  return { kind: "p", text: line };
}

/** Adds (or swaps) the prefix for a block kind, keeping the text. */
export function applyLineKind(line: string, kind: BlockKind, index = 1): string {
  const { text } = parseLine(line);
  switch (kind) {
    case "h2":
      return `## ${text}`;
    case "h3":
      return `### ${text}`;
    case "ul":
      return `- ${text}`;
    case "ol":
      return `${index}. ${text}`;
    default:
      return text;
  }
}

export function markupToHtml(markup: string): string {
  const lines = markup.replace(/\r\n/g, "\n").split("\n");
  const out: string[] = [];
  let listOpen: "ul" | "ol" | null = null;

  const closeList = () => {
    if (listOpen) {
      out.push(`</${listOpen}>`);
      listOpen = null;
    }
  };

  for (const raw of lines) {
    const line = raw.trimEnd();
    const { kind, text } = parseLine(line);

    if (kind === "ul" || kind === "ol") {
      if (listOpen !== kind) {
        closeList();
        out.push(`<${kind}>`);
        listOpen = kind;
      }
      out.push(`<li>${inlineToHtml(text)}</li>`);
      continue;
    }

    closeList();
    if (!text.trim()) {
      // A blank line the teacher actually typed is a deliberate gap; the
      // reader gives <p> a bottom margin, so this keeps that spacing.
      out.push("<p><br></p>");
      continue;
    }
    out.push(`<${kind}>${inlineToHtml(text)}</${kind}>`);
  }
  closeList();

  // Trailing blank paragraphs are an artefact of typing, not content.
  while (out.length && out[out.length - 1] === "<p><br></p>") out.pop();
  return out.join("");
}

/* ------------------------------------------------------------ html -> markup */

function inlineToMarkup(html: string): string {
  let out = html;
  out = out.replace(/<\s*(?:b|strong)\s*>([\s\S]*?)<\s*\/\s*(?:b|strong)\s*>/gi, "**$1**");
  out = out.replace(/<\s*(?:i|em)\s*>([\s\S]*?)<\s*\/\s*(?:i|em)\s*>/gi, "*$1*");
  out = out.replace(/<\s*u\s*>([\s\S]*?)<\s*\/\s*u\s*>/gi, "__$1__");
  out = out.replace(/<\s*(?:s|strike|del)\s*>([\s\S]*?)<\s*\/\s*(?:s|strike|del)\s*>/gi, "~~$1~~");
  out = out.replace(/<[^>]+>/g, ""); // any surviving tag is not in our vocabulary
  return unescapeHtml(out).trim();
}

/**
 * Best-effort inverse of markupToHtml, so a desktop-authored note can be
 * opened and edited on a phone. Unknown tags degrade to their text rather
 * than being dropped -- losing a teacher's words would be worse than losing
 * their formatting.
 */
export function htmlToMarkup(html: string): string {
  if (!html) return "";
  const lines: string[] = [];
  // One pass over the block-level tags, in document order.
  const blockRe =
    /<\s*(h2|h3|p|li)\s*>([\s\S]*?)<\s*\/\s*\1\s*>|<\s*(ul|ol)\s*>|<\s*\/\s*(ul|ol)\s*>/gi;
  let listKind: "ul" | "ol" | null = null;
  let olIndex = 0;
  let m: RegExpExecArray | null;
  let consumedAny = false;

  while ((m = blockRe.exec(html)) !== null) {
    if (m[3]) {
      listKind = m[3].toLowerCase() as "ul" | "ol";
      olIndex = 0;
      continue;
    }
    if (m[4]) {
      listKind = null;
      continue;
    }
    consumedAny = true;
    const tag = (m[1] || "").toLowerCase();
    const inner = m[2] ?? "";
    // <p><br></p> is the blank line the sanitizer deliberately preserves.
    if (tag === "p" && /^\s*<\s*br\s*\/?\s*>\s*$/i.test(inner)) {
      lines.push("");
      continue;
    }
    const text = inlineToMarkup(inner);
    if (tag === "h2") lines.push(`## ${text}`);
    else if (tag === "h3") lines.push(`### ${text}`);
    else if (tag === "li") {
      if (listKind === "ol") {
        olIndex += 1;
        lines.push(`${olIndex}. ${text}`);
      } else lines.push(`- ${text}`);
    } else lines.push(text);
  }

  // No recognised block tags at all: treat the whole thing as inline text so
  // a plain-text or <div>-wrapped note still opens with its words intact.
  if (!consumedAny) return inlineToMarkup(html);
  return lines.join("\n");
}

/* -------------------------------------------------------------- sanitize */

const ALLOWED = new Set(["h2", "h3", "p", "ul", "ol", "li", "b", "strong", "i", "em", "u", "s", "strike", "del", "br"]);

/**
 * Allowlist sanitizer. The web build used DOMParser; there is no DOM here, so
 * this works on the tag stream directly. Anything outside the vocabulary the
 * reader styles is dropped, including every attribute -- none of our tags take
 * one, so there is nothing legitimate to keep, and no event handler or
 * javascript: URL can survive having its attribute removed.
 */
export function sanitizeNoteHtml(html: string): string {
  if (!html) return "";
  let out = html;
  // Whole elements whose content must not survive either.
  out = out.replace(
    /<\s*(script|style|iframe|object|embed|noscript|template)[\s\S]*?<\s*\/\s*\1\s*>/gi,
    ""
  );
  // Void/dangling versions of the same, plus link/meta.
  out = out.replace(/<\s*\/?\s*(script|style|iframe|object|embed|link|meta|noscript|template)\b[^>]*>/gi, "");
  // Every remaining tag: keep it only if allowed, and always without attributes.
  out = out.replace(/<\s*(\/?)\s*([a-zA-Z][a-zA-Z0-9]*)\b[^>]*>/g, (_all, slash: string, name: string) => {
    const tag = name.toLowerCase();
    if (!ALLOWED.has(tag)) return "";
    return `<${slash ? "/" : ""}${tag}>`;
  });
  // Empty paragraphs left behind by editing, but not the deliberate blank line.
  out = out.replace(/<p>\s*<\/p>/gi, "");
  return out;
}

/** True once the markup carries actual words rather than just empty tags. */
export function htmlHasText(html: string): boolean {
  return html.replace(/<[^>]*>/g, "").replace(/&nbsp;/g, " ").trim().length > 0;
}

/* --------------------------------------------------- selection-based marks */

/**
 * Wraps (or unwraps) the given selection with an inline mark and reports where
 * the caret should land. This is the explicit equivalent of
 * document.execCommand("bold") -- the string is edited at the selection
 * offsets instead of the browser mutating a contentEditable DOM.
 *
 * With an empty selection it inserts the delimiter pair and places the caret
 * between them, so the next keystroke is already inside the mark.
 */
export function toggleMarkAtSelection(
  text: string,
  start: number,
  end: number,
  mark: InlineMark
): { text: string; selection: { start: number; end: number } } {
  const d = INLINE_MARKS[mark];
  const before = text.slice(0, start);
  const selected = text.slice(start, end);
  const after = text.slice(end);

  // Already wrapped, either inside the selection or just outside it: remove.
  if (selected.startsWith(d) && selected.endsWith(d) && selected.length >= d.length * 2) {
    const inner = selected.slice(d.length, selected.length - d.length);
    return {
      text: before + inner + after,
      selection: { start, end: start + inner.length },
    };
  }
  if (before.endsWith(d) && after.startsWith(d)) {
    return {
      text: before.slice(0, -d.length) + selected + after.slice(d.length),
      selection: { start: start - d.length, end: end - d.length },
    };
  }

  const next = before + d + selected + d + after;
  return selected.length === 0
    ? { text: next, selection: { start: start + d.length, end: start + d.length } }
    : { text: next, selection: { start: start + d.length, end: end + d.length } };
}

/** Renumbers `1.` lists after an insert or delete, so they read in order. */
export function renumberOrderedLists(markup: string): string {
  let n = 0;
  return markup
    .split("\n")
    .map((line) => {
      const isOl = /^\d+\.\s/.test(line);
      if (!isOl) {
        n = 0;
        return line;
      }
      n += 1;
      return line.replace(/^\d+\.\s/, `${n}. `);
    })
    .join("\n");
}

/* ------------------------------------------------------------- rendering */

export type InlineSegment = {
  text: string;
  bold?: boolean;
  italic?: boolean;
  underline?: boolean;
  strike?: boolean;
};

/**
 * Splits one markup line into styled runs for rendering. React Native has no
 * dangerouslySetInnerHTML, so the reader composes nested <Text> instead -- this
 * is what feeds it.
 *
 * Marks may nest (`**bold *and italic* **`); the scanner keeps a counter per
 * mark rather than a single flag so an inner close cannot clear an outer one.
 */
export function parseInline(line: string): InlineSegment[] {
  const segs: InlineSegment[] = [];
  const active = { bold: 0, italic: 0, underline: 0, strike: 0 };
  let buf = "";

  const flush = () => {
    if (!buf) return;
    segs.push({
      text: buf,
      ...(active.bold ? { bold: true } : {}),
      ...(active.italic ? { italic: true } : {}),
      ...(active.underline ? { underline: true } : {}),
      ...(active.strike ? { strike: true } : {}),
    });
    buf = "";
  };

  for (let i = 0; i < line.length; ) {
    const two = line.slice(i, i + 2);
    if (two === "**") {
      flush();
      active.bold = active.bold ? 0 : 1;
      i += 2;
      continue;
    }
    if (two === "__") {
      flush();
      active.underline = active.underline ? 0 : 1;
      i += 2;
      continue;
    }
    if (two === "~~") {
      flush();
      active.strike = active.strike ? 0 : 1;
      i += 2;
      continue;
    }
    if (line[i] === "*") {
      flush();
      active.italic = active.italic ? 0 : 1;
      i += 1;
      continue;
    }
    buf += line[i];
    i += 1;
  }
  flush();
  return segs;
}

export type RenderLine = { kind: BlockKind; segments: InlineSegment[]; marker?: string };

/**
 * Turns stored note html into lines ready to render. Routes through
 * htmlToMarkup so there is exactly one HTML parser in this file to keep
 * correct, rather than a second one that could drift from it.
 */
export function htmlToRenderLines(html: string): RenderLine[] {
  const markup = htmlToMarkup(sanitizeNoteHtml(html));
  if (!markup) return [];
  return markup.split("\n").map((line) => {
    const { kind, text } = parseLine(line);
    const marker = kind === "ul" ? "•" : kind === "ol" ? `${line.match(/^(\d+)\./)?.[1] ?? ""}.` : undefined;
    return { kind, segments: parseInline(text), marker };
  });
}
