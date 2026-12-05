/**
 * The note HTML layer is the one piece whose bugs are invisible and
 * destructive: a bad round-trip silently rewrites a teacher's lesson. These
 * assert the NoteBlock contract the desktop app and the student reader share.
 *
 * Run: node --experimental-strip-types tests/note-markup.test.mjs
 */
import assert from "node:assert/strict";
import test from "node:test";
import {
  htmlHasText,
  htmlToMarkup,
  markupToHtml,
  renumberOrderedLists,
  sanitizeNoteHtml,
  toggleMarkAtSelection,
  applyLineKind,
  parseLine,
  parseInline,
  htmlToRenderLines,
} from "../src/lib/note-markup.ts";

test("block kinds map to the reader's tag vocabulary", () => {
  assert.equal(markupToHtml("## Water cycle"), "<h2>Water cycle</h2>");
  assert.equal(markupToHtml("### Evaporation"), "<h3>Evaporation</h3>");
  assert.equal(markupToHtml("Plain sentence."), "<p>Plain sentence.</p>");
});

test("consecutive bullets share one <ul>", () => {
  assert.equal(markupToHtml("- one\n- two"), "<ul><li>one</li><li>two</li></ul>");
});

test("numbered lines share one <ol> and a switch closes the previous list", () => {
  assert.equal(markupToHtml("1. a\n2. b"), "<ol><li>a</li><li>b</li></ol>");
  assert.equal(
    markupToHtml("- bullet\n1. number"),
    "<ul><li>bullet</li></ul><ol><li>number</li></ol>"
  );
});

test("a list is closed before a following paragraph", () => {
  assert.equal(markupToHtml("- a\nAfter"), "<ul><li>a</li></ul><p>After</p>");
});

test("inline marks, including bold not being eaten by italic", () => {
  assert.equal(markupToHtml("**bold**"), "<p><b>bold</b></p>");
  assert.equal(markupToHtml("*italic*"), "<p><i>italic</i></p>");
  assert.equal(markupToHtml("__under__"), "<p><u>under</u></p>");
  assert.equal(markupToHtml("~~gone~~"), "<p><s>gone</s></p>");
  assert.equal(markupToHtml("**b** and *i*"), "<p><b>b</b> and <i>i</i></p>");
});

test("a deliberate blank line survives, trailing ones do not", () => {
  assert.equal(markupToHtml("a\n\nb"), "<p>a</p><p><br></p><p>b</p>");
  assert.equal(markupToHtml("a\n\n\n"), "<p>a</p>");
});

test("text is escaped so a note cannot inject markup", () => {
  assert.equal(
    markupToHtml("5 < 6 & 7 > 2"),
    "<p>5 &lt; 6 &amp; 7 &gt; 2</p>"
  );
  assert.equal(markupToHtml("<script>alert(1)</script>"), "<p>&lt;script&gt;alert(1)&lt;/script&gt;</p>");
});

test("round-trips markup -> html -> markup", () => {
  const cases = [
    "## Heading\nBody text.",
    "- one\n- two\nAfter the list",
    "1. first\n2. second",
    "**bold** and *italic* and __under__ and ~~strike~~",
    "Para one\n\nPara two",
    "### Sub\n- a\n1. b\nTail",
  ];
  for (const src of cases) {
    assert.equal(htmlToMarkup(markupToHtml(src)), src, `round-trip failed for: ${src}`);
  }
});

test("opens desktop-authored html, including tag synonyms", () => {
  assert.equal(htmlToMarkup("<p><strong>hi</strong></p>"), "**hi**");
  assert.equal(htmlToMarkup("<p><em>hi</em></p>"), "*hi*");
  assert.equal(htmlToMarkup("<h2>T</h2><p>b</p>"), "## T\nb");
  assert.equal(htmlToMarkup("<ol><li>x</li><li>y</li></ol>"), "1. x\n2. y");
});

test("html with no known block tags still yields its words", () => {
  assert.equal(htmlToMarkup("<div>just words</div>"), "just words");
  assert.equal(htmlToMarkup("bare text"), "bare text");
});

test("entities decode on the way back", () => {
  assert.equal(htmlToMarkup("<p>5 &lt; 6 &amp; ok</p>"), "5 < 6 & ok");
});

test("sanitizer drops scripts with their content", () => {
  assert.equal(sanitizeNoteHtml("<p>ok</p><script>steal()</script>"), "<p>ok</p>");
  assert.equal(sanitizeNoteHtml("<style>p{}</style><p>ok</p>"), "<p>ok</p>");
  assert.equal(sanitizeNoteHtml("<iframe src=x></iframe><p>ok</p>"), "<p>ok</p>");
});

test("sanitizer strips every attribute, so no handler or javascript: survives", () => {
  assert.equal(sanitizeNoteHtml('<p onclick="x()">hi</p>'), "<p>hi</p>");
  assert.equal(sanitizeNoteHtml('<b onmouseover="x">hi</b>'), "<b>hi</b>");
  assert.equal(sanitizeNoteHtml('<p class="z" data-x="1">hi</p>'), "<p>hi</p>");
});

test("sanitizer keeps the reader's vocabulary and drops the rest", () => {
  assert.equal(sanitizeNoteHtml("<h2>a</h2><ul><li>b</li></ul>"), "<h2>a</h2><ul><li>b</li></ul>");
  assert.equal(sanitizeNoteHtml("<div><p>a</p></div>"), "<p>a</p>");
  assert.equal(sanitizeNoteHtml("<p><br></p>"), "<p><br></p>");
});

test("htmlHasText distinguishes words from empty tags", () => {
  assert.equal(htmlHasText("<p><br></p>"), false);
  assert.equal(htmlHasText("<p>&nbsp;</p>"), false);
  assert.equal(htmlHasText("<p>a</p>"), true);
});

test("toggleMarkAtSelection wraps a selection and reports the caret", () => {
  const r = toggleMarkAtSelection("hello world", 6, 11, "bold");
  assert.equal(r.text, "hello **world**");
  assert.deepEqual(r.selection, { start: 8, end: 13 });
  assert.equal(markupToHtml(r.text), "<p>hello <b>world</b></p>");
});

test("toggling the same selection again removes the mark", () => {
  const on = toggleMarkAtSelection("hello world", 6, 11, "bold");
  const off = toggleMarkAtSelection(on.text, on.selection.start, on.selection.end, "bold");
  assert.equal(off.text, "hello world");
  assert.deepEqual(off.selection, { start: 6, end: 11 });
});

test("an empty selection inserts the pair and puts the caret inside", () => {
  const r = toggleMarkAtSelection("ab", 1, 1, "italic");
  assert.equal(r.text, "a**b");
  assert.deepEqual(r.selection, { start: 2, end: 2 });
});

test("parseLine and applyLineKind are inverses", () => {
  assert.deepEqual(parseLine("## T"), { kind: "h2", text: "T" });
  assert.deepEqual(parseLine("3. x"), { kind: "ol", text: "x" });
  assert.equal(applyLineKind("## T", "p"), "T");
  assert.equal(applyLineKind("plain", "h3"), "### plain");
  assert.equal(applyLineKind("- x", "ol", 2), "2. x");
});

test("ordered lists renumber after an edit", () => {
  assert.equal(renumberOrderedLists("1. a\n5. b\n9. c"), "1. a\n2. b\n3. c");
  assert.equal(renumberOrderedLists("1. a\ntext\n7. b"), "1. a\ntext\n1. b");
});

test("parseInline splits styled runs", () => {
  assert.deepEqual(parseInline("plain"), [{ text: "plain" }]);
  assert.deepEqual(parseInline("**b**"), [{ text: "b", bold: true }]);
  assert.deepEqual(parseInline("a **b** c"), [
    { text: "a " },
    { text: "b", bold: true },
    { text: " c" },
  ]);
});

test("parseInline keeps nested marks from cancelling each other", () => {
  assert.deepEqual(parseInline("**bold *both* bold**"), [
    { text: "bold ", bold: true },
    { text: "both", bold: true, italic: true },
    { text: " bold", bold: true },
  ]);
});

test("htmlToRenderLines yields block kinds, markers and runs", () => {
  const lines = htmlToRenderLines("<h2>T</h2><ul><li>one</li></ul><ol><li>x</li><li>y</li></ol>");
  assert.equal(lines[0].kind, "h2");
  assert.deepEqual(lines[0].segments, [{ text: "T" }]);
  assert.equal(lines[1].kind, "ul");
  assert.equal(lines[1].marker, "•");
  assert.equal(lines[2].marker, "1.");
  assert.equal(lines[3].marker, "2.");
});

test("htmlToRenderLines sanitizes before rendering", () => {
  const lines = htmlToRenderLines("<p>ok</p><script>bad()</script>");
  assert.equal(lines.length, 1);
  assert.deepEqual(lines[0].segments, [{ text: "ok" }]);
});
