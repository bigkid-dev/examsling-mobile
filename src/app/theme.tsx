/** Ported from renderTheme() -- the Appearance screen. */
import { router } from "expo-router";
import { Moon, Smartphone, Sun } from "lucide-react-native";
import React from "react";
import { ScrollView, StyleSheet, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import { ChoiceRow } from "@/components/choice-row";
import { Body, Header } from "@/components/ui";
import { useI18n } from "@/i18n";
import type { ThemePreference } from "@/lib/store";
import { radius, useTheme } from "@/theme";

export default function ThemeScreen() {
  const { t } = useI18n();
  const { c, preference, setPreference } = useTheme();

  const options: { id: ThemePreference; label: string; sub: string; icon: React.ReactNode }[] = [
    { id: "system", label: t("theme.system"), sub: t("theme.systemSub"), icon: <Smartphone size={18} color={c.accent} /> },
    { id: "light", label: t("theme.light"), sub: t("theme.lightSub"), icon: <Sun size={18} color={c.accent} /> },
    { id: "dark", label: t("theme.dark"), sub: t("theme.darkSub"), icon: <Moon size={18} color={c.accent} /> },
  ];

  return (
    <SafeAreaView style={[s.fill, { backgroundColor: c.paper }]} edges={["top"]}>
      <ScrollView contentContainerStyle={s.scroll}>
        <Header
          title={t("theme.title")}
          subtitle={t("theme.subtitle")}
          onBack={() => router.back()}
          backLabel={t("common.close")}
        />
        <Body>
          <View style={[s.list, { backgroundColor: c.card }]} accessibilityRole="radiogroup">
            {options.map((o, i) => (
              <ChoiceRow
                key={o.id}
                icon={o.icon}
                label={o.label}
                sub={o.sub}
                selected={o.id === preference}
                onPress={() => setPreference(o.id)}
                last={i === options.length - 1}
              />
            ))}
          </View>
        </Body>
      </ScrollView>
    </SafeAreaView>
  );
}

const s = StyleSheet.create({
  fill: { flex: 1 },
  scroll: { flexGrow: 1, paddingBottom: 24 },
  list: { borderRadius: radius.card, overflow: "hidden" },
});
