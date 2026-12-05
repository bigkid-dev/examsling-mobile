/**
 * Ported from renderLanguage(). All six languages ship inside the app
 * (src/i18n), so switching is instant and offline -- no download.
 */
import { router } from "expo-router";
import { ScrollView, StyleSheet, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import { ChoiceRow } from "@/components/choice-row";
import { Body, Header } from "@/components/ui";
import { LANGUAGES, useI18n } from "@/i18n";
import { font, radius, useTheme } from "@/theme";

export default function LanguageScreen() {
  const { t, lang, setLanguage } = useI18n();
  const { c } = useTheme();

  return (
    <SafeAreaView style={[s.fill, { backgroundColor: c.paper }]} edges={["top"]}>
      <ScrollView contentContainerStyle={s.scroll}>
        <Header
          title={t("language.title")}
          subtitle={t("language.subtitle")}
          onBack={() => router.back()}
          backLabel={t("common.close")}
        />
        <Body>
          <View style={[s.list, { backgroundColor: c.card }]} accessibilityRole="radiogroup">
            {LANGUAGES.map((l, i) => (
              <ChoiceRow
                key={l.id}
                label={l.native}
                sub={l.native !== l.label ? l.label : undefined}
                selected={l.id === lang}
                onPress={() => setLanguage(l.id)}
                last={i === LANGUAGES.length - 1}
              />
            ))}
          </View>
          <Text style={[s.note, { color: c.mist }]}>{t("language.note")}</Text>
        </Body>
      </ScrollView>
    </SafeAreaView>
  );
}

const s = StyleSheet.create({
  fill: { flex: 1 },
  scroll: { flexGrow: 1, paddingBottom: 24 },
  list: { borderRadius: radius.card, overflow: "hidden" },
  note: { fontFamily: font.regular, fontSize: 12, textAlign: "center", lineHeight: 18, paddingTop: 16, paddingHorizontal: 10 },
});
