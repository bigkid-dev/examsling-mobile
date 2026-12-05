/**
 * The four-tab shell, ported from the .tabbar block in index.css.
 *
 * Design details that are easy to lose and were deliberate on the web:
 *   * labels are visually hidden (.sr-only) -- the icon plus a dot carries it
 *   * the active tab shows a 10x5 caramel dot underneath, not a text colour
 *   * the active icon is duotone: stroked, plus an 18%-opacity fill
 *   * the bar has 24px top corners and pulls up 24px over the page beneath it
 */
import { Redirect, Tabs } from "expo-router";
import { BarChart3, ClipboardList, Home, User } from "lucide-react-native";
import React from "react";
import { Platform, Pressable, StyleSheet, Text, View } from "react-native";

import { useI18n } from "@/i18n";
import { useChildData } from "@/lib/child-data";
import { useSession } from "@/lib/session";
import { font, radius, useTheme } from "@/theme";
// expo-router 58 vendors react-navigation; "expo-router/tabs" is the public path.
import type { BottomTabBarProps } from "expo-router/tabs";

const ICONS = {
  index: Home,
  work: ClipboardList,
  results: BarChart3,
  me: User,
} as const;

function TabBar({ state, descriptors, navigateToTab, insets }: BottomTabBarProps) {
  const { c } = useTheme();
  // Read here rather than in TabsLayout: this component re-renders when the
  // shared sync lands, so the badge actually tracks the data.
  const { overview } = useChildData();
  const openWork: number = overview?.activeAssignmentsCount ?? 0;

  return (
    <View
      style={[
        s.tabbar,
        {
          backgroundColor: c.card,
          paddingBottom: Math.max(insets.bottom, 8) + 16,
          shadowColor: "#242424",
        },
      ]}
    >
      {state.routes.map((route: (typeof state.routes)[number], i: number) => {
        const on = state.index === i;
        const Icon = ICONS[route.name as keyof typeof ICONS];
        if (!Icon) return null;
        const { tabBarAccessibilityLabel } = descriptors[route.key].options;
        const badge = route.name === "work" && openWork > 0 ? openWork : undefined;

        return (
          <Pressable
            key={route.key}
            accessibilityRole="tab"
            accessibilityState={{ selected: on }}
            accessibilityLabel={tabBarAccessibilityLabel}
            // expo-router 58's tab bar contract: navigateToTab(routeKey), not
            // navigation.navigate(name). It handles the tabPress emit itself.
            onPress={() => {
              if (!on) navigateToTab(route.key);
            }}
            style={s.tab}
          >
            <Icon
              size={21}
              color={on ? c.accent : c.mist}
              // Duotone when active: the web did this by cloning the lucide
              // element with fill + fillOpacity.
              fill={on ? c.accent : "none"}
              fillOpacity={on ? 0.18 : 0}
            />
            <View style={[s.tabDot, on ? { backgroundColor: c.accent } : null]} />
            {badge ? (
              <View style={[s.tabBadge, { backgroundColor: c.accent }]}>
                <Text style={s.tabBadgeText}>{badge}</Text>
              </View>
            ) : null}
          </Pressable>
        );
      })}
    </View>
  );
}

export default function TabsLayout() {
  const { t } = useI18n();
  const { role } = useSession();

  // Nobody signed in: the tabs have no student to show, and rendering them
  // anyway produced a Home screen full of placeholder "Student" data.
  if (role === null) return <Redirect href="/login" />;

  return (
    <Tabs tabBar={(p) => <TabBar {...p} />} screenOptions={{ headerShown: false }}>
      <Tabs.Screen name="index" options={{ tabBarAccessibilityLabel: t("tab.home") }} />
      <Tabs.Screen
        name="work"
        options={{ tabBarAccessibilityLabel: t("tab.work") }}
      />
      <Tabs.Screen name="results" options={{ tabBarAccessibilityLabel: t("tab.results") }} />
      <Tabs.Screen name="me" options={{ tabBarAccessibilityLabel: t("tab.account") }} />
    </Tabs>
  );
}

const s = StyleSheet.create({
  tabbar: {
    flexDirection: "row",
    justifyContent: "center",
    gap: 32,
    paddingTop: 24,
    paddingHorizontal: 24,
    borderTopLeftRadius: radius.bar,
    borderTopRightRadius: radius.bar,
    marginTop: -radius.bar,
    zIndex: 10,
    // --shadow-bar: 0 -8px 24px -12px rgba(36,36,36,.18)
    shadowOpacity: 0.18,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: -8 },
    ...Platform.select({ android: { elevation: 12 }, default: {} }),
  },
  tab: { width: 48, alignItems: "center", gap: 6, position: "relative" },
  tabDot: { width: 10, height: 5, borderRadius: 18, backgroundColor: "transparent" },
  tabBadge: {
    position: "absolute",
    top: -6,
    right: 4,
    minWidth: 16,
    height: 16,
    paddingHorizontal: 4,
    borderRadius: radius.chip,
    alignItems: "center",
    justifyContent: "center",
  },
  tabBadgeText: { fontFamily: font.semibold, fontSize: 9, color: "#fff" },
});
