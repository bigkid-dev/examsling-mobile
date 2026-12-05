/**
 * The .lang-row radio used by both the Language and Appearance screens:
 * optional leading icon tile, label + sub line, caramel check when selected.
 */
import { Check } from "lucide-react-native";
import React from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";

import { font, radius, useTheme } from "@/theme";

export function ChoiceRow({
  icon,
  label,
  sub,
  selected,
  onPress,
  last,
}: {
  icon?: React.ReactNode;
  label: string;
  sub?: string;
  selected: boolean;
  onPress: () => void;
  last?: boolean;
}) {
  const { c } = useTheme();
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="radio"
      accessibilityState={{ checked: selected }}
      style={({ pressed }) => [
        s.row,
        {
          borderBottomColor: c.lineSoft,
          borderBottomWidth: last ? 0 : 1,
          backgroundColor: pressed ? c.chip : "transparent",
        },
      ]}
    >
      {icon ? <View style={[s.ic, { backgroundColor: c.chip }]}>{icon}</View> : null}
      <View style={s.text}>
        <Text style={[s.label, { color: c.ink }]}>{label}</Text>
        {sub ? <Text style={[s.sub, { color: c.mist }]}>{sub}</Text> : null}
      </View>
      {selected ? (
        <View style={[s.check, { backgroundColor: c.accent }]}>
          <Check size={16} strokeWidth={3} color="#fff" />
        </View>
      ) : null}
    </Pressable>
  );
}

const s = StyleSheet.create({
  row: { width: "100%", flexDirection: "row", alignItems: "center", gap: 16, padding: 16 },
  ic: {
    width: 44,
    height: 44,
    borderRadius: radius.input,
    alignItems: "center",
    justifyContent: "center",
  },
  text: { flex: 1, minWidth: 0 },
  label: { fontFamily: font.semibold, fontSize: 16, lineHeight: 24 },
  sub: { fontFamily: font.regular, fontSize: 12, marginTop: 4, lineHeight: 14 },
  check: { width: 24, height: 24, borderRadius: 12, alignItems: "center", justifyContent: "center" },
});
