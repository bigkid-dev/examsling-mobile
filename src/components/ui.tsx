/**
 * Shared primitives, ported 1:1 from parent-app's Header / Row / Ring /
 * EmptyArt / StateMessage and the matching index.css rules. Every number here
 * came off a real CSS rule -- padding, line heights, the 7px ring stroke, the
 * 44px icon-button box -- so the Expo build reads as the same app rather than
 * a lookalike. Colour always comes from useTheme(), never a literal.
 */
import { ArrowLeft, ChevronRight } from "lucide-react-native";
import React from "react";
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
  type StyleProp,
  type ViewStyle,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import Svg, { Circle, Ellipse, Path, Rect } from "react-native-svg";

import { font, radius, useTheme } from "@/theme";

/* ---------------------------------------------------------------- .screen-view */

export function Screen({
  children,
  scroll = true,
  refreshControl,
}: {
  children: React.ReactNode;
  scroll?: boolean;
  refreshControl?: React.ReactElement;
}) {
  const { c } = useTheme();
  if (!scroll) {
    return (
      <SafeAreaView style={[s.screen, { backgroundColor: c.paper }]} edges={["top"]}>
        {children}
      </SafeAreaView>
    );
  }
  return (
    <SafeAreaView style={[s.screen, { backgroundColor: c.paper }]} edges={["top"]}>
      <ScrollView
        contentContainerStyle={s.scrollInner}
        keyboardShouldPersistTaps="handled"
        refreshControl={refreshControl}
      >
        {children}
      </ScrollView>
    </SafeAreaView>
  );
}

/* ---------------------------------------------------------------- .hd */

export function Header({
  title,
  subtitle,
  onBack,
  backLabel,
  right,
  children,
}: {
  title: string;
  subtitle?: string;
  onBack?: () => void;
  backLabel?: string;
  right?: React.ReactNode;
  children?: React.ReactNode;
}) {
  const { c } = useTheme();
  return (
    <View style={s.hd}>
      <View style={s.hdRow}>
        {onBack ? (
          <IconButton onPress={onBack} label={backLabel}>
            <ArrowLeft size={20} color={c.ink} />
          </IconButton>
        ) : null}
        <View style={s.hdText}>
          {/* .hd-title centres itself once there is a back button -- .hd-row.nav */}
          <Text style={[s.hdTitle, { color: c.ink }, onBack ? s.hdTitleNav : null]}>
            {title}
          </Text>
          {subtitle ? (
            <Text style={[s.hdSub, { color: c.mist }, onBack ? s.hdTitleNav : null]}>
              {subtitle}
            </Text>
          ) : null}
        </View>
        {right}
        {onBack && !right ? <View style={s.hdSpacer} /> : null}
      </View>
      {children ? <View style={s.hdExtra}>{children}</View> : null}
    </View>
  );
}

export function Body({ children, style }: { children: React.ReactNode; style?: StyleProp<ViewStyle> }) {
  return <View style={[s.body, style]}>{children}</View>;
}

/* ---------------------------------------------------------------- .card */

export function Card({ children, style }: { children: React.ReactNode; style?: StyleProp<ViewStyle> }) {
  const { c } = useTheme();
  return <View style={[s.card, { backgroundColor: c.card }, style]}>{children}</View>;
}

/* ---------------------------------------------------------------- .row */

export function Row({
  icon,
  label,
  sub,
  value,
  tone,
  onPress,
  trailing,
  last,
}: {
  icon?: React.ReactNode;
  label: string;
  sub?: string;
  value?: React.ReactNode;
  tone?: "success" | "warn";
  onPress?: () => void;
  trailing?: React.ReactNode;
  /** Suppresses the 1px divider on the final row of a group. */
  last?: boolean;
}) {
  const { c } = useTheme();
  const toneColor = tone === "success" ? c.success : tone === "warn" ? c.warn : c.ink;

  const content = (
    <>
      {icon ? <View style={s.rowIc}>{icon}</View> : null}
      <View style={s.rowText}>
        <Text style={[s.rowLabel, { color: c.ink }]}>{label}</Text>
        {sub ? <Text style={[s.rowSub, { color: c.mist }]}>{sub}</Text> : null}
      </View>
      {value != null && value !== "" ? (
        typeof value === "string" ? (
          <Text style={[s.rowValue, { color: toneColor }]}>{value}</Text>
        ) : (
          value
        )
      ) : null}
      {trailing ?? (onPress ? <ChevronRight size={18} color={c.line} /> : null)}
    </>
  );

  const style: StyleProp<ViewStyle> = [
    s.row,
    { borderBottomColor: c.lineSoft, borderBottomWidth: last ? 0 : StyleSheet.hairlineWidth },
  ];

  return onPress ? (
    <Pressable
      style={({ pressed }) => [style, pressed ? { backgroundColor: c.chip } : null]}
      onPress={onPress}
      accessibilityRole="button"
    >
      {content}
    </Pressable>
  ) : (
    <View style={style}>{content}</View>
  );
}

/* ---------------------------------------------------------------- .ring */

/** Attendance ring for the Home overview card. */
export function Ring({ value }: { value: number | null }) {
  const { c } = useTheme();
  const r = 30;
  const circ = 2 * Math.PI * r;
  const v = value == null ? 0 : Math.max(0, Math.min(100, value));
  return (
    <View style={s.ringBox}>
      {/* The web version rotated the whole <svg> -90deg so the arc starts at
          12 o'clock, then counter-rotated the label. Rotating the two circles
          instead keeps the text upright without a second transform. */}
      <Svg width={76} height={76} viewBox="0 0 76 76">
        <Circle cx={38} cy={38} r={r} fill="none" stroke={c.lineSoft} strokeWidth={7} />
        <Circle
          cx={38}
          cy={38}
          r={r}
          fill="none"
          stroke={c.accent}
          strokeWidth={7}
          strokeLinecap="round"
          strokeDasharray={circ}
          strokeDashoffset={circ * (1 - v / 100)}
          transform="rotate(-90 38 38)"
        />
      </Svg>
      <View style={s.ringLabel} pointerEvents="none">
        <Text style={[s.ringText, { color: c.ink }]}>
          {value == null ? "—" : `${Math.round(v)}%`}
        </Text>
      </View>
    </View>
  );
}

/* ---------------------------------------------------------------- .empty-art */

/** Stack of pages with a caramel bookmark, behind every empty state. */
export function EmptyArt({ children }: { children?: React.ReactNode }) {
  const { c } = useTheme();
  return (
    <View style={s.emptyArt}>
      <Svg width={120} height={100} viewBox="0 0 120 100" fill="none">
        <Ellipse cx={60} cy={92} rx={42} ry={5} fill={c.lineSoft} />
        <Rect x={36} y={22} width={58} height={64} rx={10} fill={c.card} stroke={c.line} />
        <Rect x={26} y={12} width={58} height={64} rx={10} fill={c.accentSoft} stroke={c.accentMid} />
        <Rect x={38} y={30} width={26} height={4} rx={2} fill={c.accentMid} />
        <Rect x={38} y={40} width={34} height={4} rx={2} fill={c.accentMid} />
        <Rect x={38} y={50} width={18} height={4} rx={2} fill={c.accentMid} />
        <Path d="M66 12h12v24l-6-5-6 5V12z" fill={c.accentDeep} />
      </Svg>
      {children ? (
        <View style={[s.emptyArtIcon, { backgroundColor: c.accent }]}>{children}</View>
      ) : null}
    </View>
  );
}

/** Empty states: drawn illustration, bold title, one muted line. */
export function StateMessage({
  icon,
  title,
  message,
}: {
  icon?: React.ReactNode;
  title: string;
  message?: string;
}) {
  const { c } = useTheme();
  return (
    <View style={s.state}>
      <EmptyArt>{icon}</EmptyArt>
      <Text style={[s.stateTitle, { color: c.ink }]}>{title}</Text>
      {message ? <Text style={[s.stateMsg, { color: c.mist }]}>{message}</Text> : null}
    </View>
  );
}

/* ---------------------------------------------------------------- buttons */

export function PrimaryButton({
  label,
  onPress,
  busy,
  disabled,
  style,
}: {
  label: string;
  onPress?: () => void;
  busy?: boolean;
  disabled?: boolean;
  style?: StyleProp<ViewStyle>;
}) {
  const { c } = useTheme();
  const off = disabled || busy;
  return (
    <Pressable
      onPress={onPress}
      disabled={off}
      accessibilityRole="button"
      accessibilityState={{ disabled: !!off, busy: !!busy }}
      style={({ pressed }) => [
        s.btnPrimary,
        { backgroundColor: pressed ? c.accentDeep : c.accent, opacity: off ? 0.55 : 1 },
        style,
      ]}
    >
      {busy ? <ActivityIndicator color="#fff" /> : <Text style={s.btnPrimaryText}>{label}</Text>}
    </Pressable>
  );
}

export function IconButton({
  children,
  onPress,
  label,
}: {
  children: React.ReactNode;
  onPress?: () => void;
  label?: string;
}) {
  const { c } = useTheme();
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={label}
      hitSlop={6}
      style={({ pressed }) => [
        s.iconbtn,
        pressed ? { backgroundColor: c.chip } : null,
      ]}
    >
      {children}
    </Pressable>
  );
}

const s = StyleSheet.create({
  screen: { flex: 1 },
  scrollInner: { flexGrow: 1, paddingBottom: 40 },

  hd: { paddingTop: 20, paddingHorizontal: 24, paddingBottom: 8 },
  hdRow: { flexDirection: "row", alignItems: "center", gap: 12 },
  hdText: { flex: 1, minWidth: 0 },
  hdTitle: { fontFamily: font.semibold, fontSize: 20, lineHeight: 30 },
  hdTitleNav: { textAlign: "center" },
  hdSub: { fontFamily: font.regular, fontSize: 12, marginTop: 2, lineHeight: 14 },
  hdExtra: { marginTop: 16 },
  hdSpacer: { width: 44, height: 44 },

  body: { paddingTop: 16, paddingHorizontal: 24, paddingBottom: 24, flex: 1 },

  card: { borderRadius: radius.card, padding: 16, marginBottom: 12 },

  row: {
    width: "100%",
    flexDirection: "row",
    alignItems: "center",
    gap: 14,
    paddingVertical: 15,
    paddingHorizontal: 16,
  },
  rowIc: { width: 24, height: 24, alignItems: "center", justifyContent: "center" },
  rowText: { flex: 1, minWidth: 0, gap: 4 },
  rowLabel: { fontFamily: font.semibold, fontSize: 16, lineHeight: 24 },
  rowSub: { fontFamily: font.regular, fontSize: 12, lineHeight: 14 },
  rowValue: { fontFamily: font.semibold, fontSize: 14 },

  ringBox: { width: 76, height: 76, alignItems: "center", justifyContent: "center" },
  // RN 0.88 dropped StyleSheet.absoluteFillObject; spelled out to stay version-proof.
  ringLabel: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    alignItems: "center",
    justifyContent: "center",
  },
  ringText: { fontFamily: font.semibold, fontSize: 15 },

  emptyArt: { width: 120, height: 100, marginBottom: 12 },
  emptyArtIcon: {
    position: "absolute",
    right: 8,
    bottom: 14,
    width: 34,
    height: 34,
    borderRadius: 17,
    alignItems: "center",
    justifyContent: "center",
  },

  state: { alignItems: "center", paddingVertical: 48, paddingHorizontal: 24 },
  stateTitle: { fontFamily: font.semibold, fontSize: 16, marginBottom: 8, textAlign: "center" },
  stateMsg: {
    fontFamily: font.light,
    fontSize: 14,
    lineHeight: 21,
    textAlign: "center",
    maxWidth: 300,
  },

  btnPrimary: {
    width: "100%",
    borderRadius: radius.card,
    height: 56,
    paddingHorizontal: 20,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
  },
  btnPrimaryText: { fontFamily: font.semibold, fontSize: 16, lineHeight: 24, color: "#fff" },

  iconbtn: {
    width: 44,
    height: 44,
    borderRadius: radius.input,
    alignItems: "center",
    justifyContent: "center",
  },
});
