/** Ported from renderProfile() -- the Account tab. */
import * as Clipboard from "expo-clipboard";
import { router } from "expo-router";
import {
  Check,
  ChevronRight,
  Copy,
  IdCard,
  Languages,
  LogOut,
  Moon,
  Smartphone,
  Sun,
  User,
} from "lucide-react-native";
import { useState } from "react";
import { Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import { Body, Card, Header, IconButton, Row } from "@/components/ui";
import { LANGUAGES, useI18n } from "@/i18n";
import { useSession } from "@/lib/session";
import { getSavedSchoolInfo } from "@/lib/store";
import { font, radius, useTheme } from "@/theme";

const APP_VERSION = "1.0.1";

export default function AccountScreen() {
  const { t, lang } = useI18n();
  const { c, preference } = useTheme();
  const { child, linkedChildren, setActiveChild, signOut } = useSession();
  const [copied, setCopied] = useState(false);

  const schoolName = getSavedSchoolInfo().name || child?.className || "";
  const languageInfo = LANGUAGES.find((l) => l.id === lang) ?? LANGUAGES[0];

  async function copyUid() {
    if (!child?.studentUid) return;
    await Clipboard.setStringAsync(child.studentUid);
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  }

  // Matches the web build: sign-out is immediate, with no confirm step. Adding
  // one here would have meant inventing i18n keys that do not exist in the six
  // shipped languages, so the behaviour is kept as-is.
  function handleSignOut() {
    signOut();
    router.replace("/login");
  }

  const themeIcon =
    preference === "dark" ? (
      <Moon size={18} color={c.accent} />
    ) : preference === "light" ? (
      <Sun size={18} color={c.accent} />
    ) : (
      <Smartphone size={18} color={c.accent} />
    );
  const themeValue =
    preference === "dark" ? t("theme.dark") : preference === "light" ? t("theme.light") : t("theme.system");

  return (
    <SafeAreaView style={[s.fill, { backgroundColor: c.paper }]} edges={["top"]}>
      <ScrollView contentContainerStyle={s.scroll}>
        <Header title={t("account.title")} />
        <Body>
          <Card style={s.profile}>
            <View style={[s.avatar, { backgroundColor: c.accentSoft }]}>
              <User size={38} color={c.accent} />
            </View>
            <Text style={[s.profileName, { color: c.ink }]}>
              {t("account.parentOf", { name: child?.firstName ?? "" })}
            </Text>
            <Text style={[s.profileSub, { color: c.mist }]}>{schoolName}</Text>

            <View style={[s.uidRow, { borderTopColor: c.lineSoft }]}>
              <View style={[s.uidIc, { backgroundColor: c.chip }]}>
                <IdCard size={18} color={c.accent} />
              </View>
              <View style={s.flex1}>
                <Text style={[s.uidK, { color: c.mist }]}>
                  {t("account.studentId", { name: child?.firstName ?? "" })}
                </Text>
                <Text style={[s.uidV, { color: c.ink }]}>{child?.studentUid}</Text>
              </View>
              {copied ? (
                <Text style={[s.copied, { color: c.accent }]}>{t("account.copied")}</Text>
              ) : null}
              <IconButton onPress={copyUid} label={copied ? t("account.copied") : t("account.copy")}>
                {copied ? <Check size={16} color={c.accent} /> : <Copy size={16} color={c.accent} />}
              </IconButton>
            </View>
          </Card>

          {linkedChildren.length > 0 ? (
            <>
              <Text style={[s.sectionLabel, { color: c.ink }]}>{t("account.myChildren")}</Text>
              <View style={[s.list, { backgroundColor: c.card }]}>
                {linkedChildren.map((k, i) => {
                  const on = k.id === child?.id;
                  return (
                    <Row
                      key={k.id}
                      icon={<User size={18} color={c.accent} />}
                      label={`${k.firstName} ${k.lastName}`}
                      sub={[k.className, k.studentUid, on ? t("account.selected") : null]
                        .filter(Boolean)
                        .join(" · ")}
                      onPress={() => {
                        setActiveChild(k);
                        router.push("/(tabs)");
                      }}
                      trailing={
                        on ? (
                          <View style={[s.activeDot, { backgroundColor: c.accent }]} />
                        ) : (
                          <ChevronRight size={18} color={c.line} />
                        )
                      }
                      last={i === linkedChildren.length - 1}
                    />
                  );
                })}
              </View>
            </>
          ) : null}

          <Text style={[s.sectionLabel, { color: c.ink }]}>{t("account.settings")}</Text>
          <View style={[s.list, { backgroundColor: c.card }]}>
            <Row
              icon={<Languages size={18} color={c.accent} />}
              label={t("account.language")}
              value={languageInfo.native}
              onPress={() => router.push("/language")}
            />
            <Row
              icon={themeIcon}
              label={t("account.theme")}
              value={themeValue}
              onPress={() => router.push("/theme")}
              last
            />
          </View>

          <Pressable
            onPress={handleSignOut}
            accessibilityRole="button"
            style={({ pressed }) => [
              s.btnSecondary,
              { backgroundColor: pressed ? c.chip : c.card, borderColor: c.line },
            ]}
          >
            <LogOut size={18} color={c.ink} />
            <Text style={[s.btnSecondaryText, { color: c.ink }]}>{t("common.signOut")}</Text>
          </Pressable>

          <Text style={[s.footerNote, { color: c.mist }]}>
            {t("account.footer", { version: APP_VERSION })}
          </Text>
        </Body>
      </ScrollView>
    </SafeAreaView>
  );
}

const s = StyleSheet.create({
  fill: { flex: 1 },
  scroll: { flexGrow: 1, paddingBottom: 24 },
  flex1: { flex: 1, minWidth: 0 },

  profile: { alignItems: "center", paddingVertical: 24, paddingHorizontal: 16 },
  avatar: {
    width: 72,
    height: 72,
    borderRadius: radius.card,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 16,
  },
  profileName: { fontFamily: font.semibold, fontSize: 20, lineHeight: 30, textAlign: "center" },
  profileSub: { fontFamily: font.regular, fontSize: 12, marginTop: 4, lineHeight: 14 },
  uidRow: {
    width: "100%",
    flexDirection: "row",
    alignItems: "center",
    gap: 16,
    marginTop: 20,
    paddingTop: 16,
    borderTopWidth: 1,
  },
  uidIc: {
    width: 44,
    height: 44,
    borderRadius: radius.input,
    alignItems: "center",
    justifyContent: "center",
  },
  uidK: { fontFamily: font.regular, fontSize: 12, lineHeight: 14 },
  uidV: { fontFamily: font.semibold, fontSize: 14, marginTop: 4 },
  copied: { fontFamily: font.semibold, fontSize: 12 },

  sectionLabel: { fontFamily: font.semibold, fontSize: 16, lineHeight: 24, marginTop: 20, marginBottom: 12 },
  list: { borderRadius: radius.card, overflow: "hidden", marginBottom: 16 },
  activeDot: { width: 10, height: 5, borderRadius: 18 },

  btnSecondary: {
    width: "100%",
    borderRadius: radius.card,
    height: 56,
    borderWidth: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    marginTop: 8,
  },
  btnSecondaryText: { fontFamily: font.semibold, fontSize: 16 },
  footerNote: { fontFamily: font.regular, fontSize: 12, textAlign: "center", marginTop: 16, lineHeight: 18 },
});
