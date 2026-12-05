/**
 * Renders stored note html as native text.
 *
 * The web reader used dangerouslySetInnerHTML and let .note-chunk-text style
 * the tags. React Native has no such escape hatch, so this composes nested
 * <Text> from htmlToRenderLines() and styles each block kind to match what the
 * reader showed. Used by the editor's preview and by the student note reader,
 * so both see the same thing.
 */
import React, { useMemo } from "react";
import { StyleSheet, Text, View } from "react-native";

import { htmlToRenderLines, type InlineSegment } from "@/lib/note-markup";
import { font, useTheme } from "@/theme";

function Inline({ segments, style }: { segments: InlineSegment[]; style: any }) {
  const { c } = useTheme();
  return (
    <Text style={style}>
      {segments.map((seg, i) => (
        <Text
          key={i}
          style={[
            seg.bold ? { fontFamily: font.semibold } : null,
            seg.italic ? { fontStyle: "italic" as const } : null,
            // RN allows only one textDecorationLine, so a run that is both
            // underlined and struck through has to pick -- strike wins,
            // being the more meaningful of the two in a lesson note.
            seg.strike
              ? { textDecorationLine: "line-through" as const }
              : seg.underline
                ? { textDecorationLine: "underline" as const }
                : null,
          ]}
        >
          {seg.text}
        </Text>
      ))}
    </Text>
  );
}

export function NotePreview({ html }: { html: string }) {
  const { c } = useTheme();
  const lines = useMemo(() => htmlToRenderLines(html), [html]);

  if (lines.length === 0) return null;

  return (
    <View>
      {lines.map((line, i) => {
        if (line.kind === "ul" || line.kind === "ol") {
          return (
            <View key={i} style={s.listRow}>
              <Text style={[s.marker, { color: c.accent }]}>{line.marker}</Text>
              <Inline segments={line.segments} style={[s.p, { color: c.slate, flex: 1 }]} />
            </View>
          );
        }
        const style =
          line.kind === "h2"
            ? [s.h2, { color: c.ink }]
            : line.kind === "h3"
              ? [s.h3, { color: c.ink }]
              : [s.p, { color: c.slate }];
        // An empty paragraph is the deliberate blank line the sanitizer keeps.
        if (line.segments.length === 0) return <View key={i} style={s.gap} />;
        return <Inline key={i} segments={line.segments} style={style} />;
      })}
    </View>
  );
}

const s = StyleSheet.create({
  h2: { fontFamily: font.semibold, fontSize: 19, lineHeight: 28, marginTop: 8, marginBottom: 6 },
  h3: { fontFamily: font.semibold, fontSize: 16, lineHeight: 24, marginTop: 6, marginBottom: 4 },
  p: { fontFamily: font.regular, fontSize: 15, lineHeight: 24, marginBottom: 8 },
  listRow: { flexDirection: "row", gap: 8, marginBottom: 4, paddingLeft: 2 },
  marker: { fontFamily: font.semibold, fontSize: 15, lineHeight: 24, minWidth: 16 },
  gap: { height: 10 },
});
