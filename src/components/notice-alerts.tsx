/**
 * The heads-up banner a class update drops in as.
 *
 * Ported from parent-app/src/components/NoticeAlerts.tsx. Shaped like the
 * phone's own notification on purpose — crest, school name, time, title, body,
 * tap to open — because that is the thing a parent already knows how to read.
 *
 * Newest sits on top, at most three are drawn, and each retires on its own
 * timer so a stack cannot pile up over a screen. A swipe up dismisses, the way
 * a real notification is flicked away.
 */
import { Bell } from "lucide-react-native";
import React, { useCallback, useEffect, useRef } from "react";
import {
  Animated,
  Easing,
  PanResponder,
  Pressable,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import type { ClassUpdate } from "@/lib/class-updates";
import { font, radius, useTheme } from "@/theme";

const DISMISS_AFTER_MS = 7000;
const SWIPE_DISMISS_PX = -44;
const MAX_VISIBLE = 3;

export function NoticeAlerts({
  alerts,
  schoolName,
  nowLabel,
  dismissLabel,
  onOpen,
  onDismiss,
}: {
  alerts: ClassUpdate[];
  schoolName: string;
  nowLabel: string;
  dismissLabel: string;
  onOpen: (alert: ClassUpdate) => void;
  onDismiss: (id: string) => void;
}) {
  const insets = useSafeAreaInsets();
  if (alerts.length === 0) return null;

  return (
    <View
      style={[s.stack, { top: insets.top + 8 }]}
      // The banner floats over whatever screen is up; without this the
      // invisible container would swallow taps across the whole width.
      pointerEvents="box-none"
      accessibilityLiveRegion="polite"
    >
      {alerts.slice(0, MAX_VISIBLE).map((alert) => (
        <AlertCard
          key={alert.id}
          alert={alert}
          schoolName={schoolName}
          nowLabel={nowLabel}
          dismissLabel={dismissLabel}
          onOpen={onOpen}
          onDismiss={onDismiss}
        />
      ))}
    </View>
  );
}

function AlertCard({
  alert,
  schoolName,
  nowLabel,
  dismissLabel,
  onOpen,
  onDismiss,
}: {
  alert: ClassUpdate;
  schoolName: string;
  nowLabel: string;
  dismissLabel: string;
  onOpen: (alert: ClassUpdate) => void;
  onDismiss: (id: string) => void;
}) {
  const { c } = useTheme();
  // Kept in a ref-held Animated.Value so a drag never re-renders the card,
  // let alone the rest of the stack.
  const dragY = useRef(new Animated.Value(0)).current;
  const enter = useRef(new Animated.Value(0)).current;
  const dismissed = useRef(false);

  const retire = useCallback(() => {
    if (dismissed.current) return;
    dismissed.current = true;
    Animated.timing(enter, {
      toValue: 0,
      duration: 180,
      easing: Easing.in(Easing.quad),
      useNativeDriver: true,
    }).start(() => onDismiss(alert.id));
  }, [alert.id, enter, onDismiss]);

  useEffect(() => {
    Animated.timing(enter, {
      toValue: 1,
      duration: 260,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: true,
    }).start();
    const handle = setTimeout(retire, DISMISS_AFTER_MS);
    return () => clearTimeout(handle);
  }, [enter, retire]);

  const pan = useRef(
    PanResponder.create({
      // Claim the gesture only once it is clearly a vertical drag, so a tap
      // still reaches the button underneath.
      onMoveShouldSetPanResponder: (_e, g) => g.dy < -4 && Math.abs(g.dy) > Math.abs(g.dx),
      onPanResponderMove: (_e, g) => {
        // Upward only: dragging down should not detach it from the top.
        dragY.setValue(Math.min(0, g.dy));
      },
      onPanResponderRelease: (_e, g) => {
        if (g.dy < SWIPE_DISMISS_PX) {
          Animated.timing(dragY, {
            toValue: -160,
            duration: 140,
            useNativeDriver: true,
          }).start(retire);
          return;
        }
        Animated.spring(dragY, { toValue: 0, useNativeDriver: true, bounciness: 4 }).start();
      },
    })
  ).current;

  const accent = alert.type === "warn" ? c.warn : alert.type === "danger" ? c.danger : c.accent;

  return (
    <Animated.View
      {...pan.panHandlers}
      style={[
        s.card,
        {
          backgroundColor: c.card,
          borderColor: c.line,
          borderLeftColor: accent,
          opacity: Animated.multiply(
            enter,
            dragY.interpolate({ inputRange: [-160, 0], outputRange: [0, 1], extrapolate: "clamp" })
          ),
          transform: [
            { translateY: Animated.add(dragY, enter.interpolate({ inputRange: [0, 1], outputRange: [-24, 0] })) },
          ],
        },
      ]}
    >
      <Pressable
        onPress={() => {
          dismissed.current = true;
          onOpen(alert);
        }}
        accessibilityRole="button"
        accessibilityLabel={`${alert.title}. ${alert.message}`}
        style={s.hit}
      >
        <View style={s.head}>
          <View style={[s.appMark, { backgroundColor: c.accentSoft }]}>
            <Bell size={12} strokeWidth={2.4} color={accent} />
          </View>
          <Text style={[s.src, { color: c.mist }]} numberOfLines={1}>
            {schoolName}
          </Text>
          <Text style={[s.time, { color: c.mist }]}>{nowLabel}</Text>
        </View>
        <Text style={[s.title, { color: c.ink }]} numberOfLines={2}>
          {alert.title}
        </Text>
        {alert.message ? (
          <Text style={[s.body, { color: c.slate }]} numberOfLines={3}>
            {alert.message}
          </Text>
        ) : null}
      </Pressable>

      <Pressable
        onPress={retire}
        accessibilityRole="button"
        accessibilityLabel={dismissLabel}
        hitSlop={10}
        style={s.close}
      >
        <View style={[s.closeDot, { backgroundColor: c.lineSoft }]} />
      </Pressable>
      <View style={[s.grip, { backgroundColor: c.lineSoft }]} />
    </Animated.View>
  );
}

const s = StyleSheet.create({
  stack: { position: "absolute", left: 12, right: 12, zIndex: 100, gap: 8 },
  card: {
    borderRadius: radius.card,
    borderWidth: 1,
    borderLeftWidth: 3,
    paddingTop: 10,
    paddingBottom: 12,
    paddingHorizontal: 14,
    // Lifted clear of the screen behind it, like a real heads-up notification.
    shadowColor: "#242424",
    shadowOpacity: 0.22,
    shadowRadius: 18,
    shadowOffset: { width: 0, height: 10 },
    elevation: 10,
  },
  hit: { paddingRight: 18 },
  head: { flexDirection: "row", alignItems: "center", gap: 7, marginBottom: 5 },
  appMark: { width: 20, height: 20, borderRadius: 6, alignItems: "center", justifyContent: "center" },
  src: { fontFamily: font.semibold, fontSize: 11, flex: 1 },
  time: { fontFamily: font.regular, fontSize: 11 },
  title: { fontFamily: font.semibold, fontSize: 14.5, lineHeight: 20 },
  body: { fontFamily: font.regular, fontSize: 13, lineHeight: 18, marginTop: 2 },
  close: { position: "absolute", top: 8, right: 8, padding: 6 },
  closeDot: { width: 14, height: 2, borderRadius: 2 },
  grip: { alignSelf: "center", width: 34, height: 3, borderRadius: 3, marginTop: 8 },
});
