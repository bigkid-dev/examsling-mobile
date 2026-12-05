/**
 * Ported from renderLogin() in parent-app/src/App.tsx.
 *
 * Keeps the dark onboarding treatment: 180deg --dark-2 -> #050505 gradient,
 * white crest tile, caramel segmented role toggle, 52px light input rows
 * sitting on the dark ground.
 */
import { LinearGradient } from "expo-linear-gradient";
import { Redirect, router } from "expo-router";
import { Eye, EyeOff, Languages, Lock, User } from "lucide-react-native";
import { useState } from "react";
import {
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import { PrimaryButton } from "@/components/ui";
import { useI18n } from "@/i18n";
import { loginErrorMessage, useSession } from "@/lib/session";
import { font, radius, useTheme } from "@/theme";

type Mode = "parent" | "teacher";
type ErrorField = "uid" | "pin" | null;

export default function LoginScreen() {
  const { t, lang } = useI18n();
  const { c } = useTheme();
  const { role, loginParent, loginTeacher } = useSession();

  const [mode, setMode] = useState<Mode>("parent");
  const [uid, setUid] = useState("");
  const [pin, setPin] = useState("");
  const [showPin, setShowPin] = useState(false);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [errorField, setErrorField] = useState<ErrorField>(null);

  // Already signed in (app relaunch, or role switch) -- skip straight through.
  if (role === "parent") return <Redirect href="/(tabs)" />;
  if (role === "teacher") return <Redirect href="/(tabs)" />;

  function switchMode(m: Mode) {
    setMode(m);
    setError("");
    setErrorField(null);
  }

  async function submitParent() {
    if (!uid.trim()) {
      setError(t("login.uidError"));
      setErrorField("uid");
      return;
    }
    if (!pin.trim()) {
      setError(t("login.pinError"));
      setErrorField("pin");
      return;
    }
    setBusy(true);
    setError("");
    setErrorField(null);
    try {
      await loginParent(uid, pin);
      router.replace("/(tabs)");
    } catch (err) {
      setError(loginErrorMessage(err, t, t("login.invalid")));
    } finally {
      setBusy(false);
    }
  }

  async function submitTeacher() {
    if (!email.trim()) {
      setError("Enter your email.");
      return;
    }
    if (!password.trim()) {
      setError("Enter your password.");
      return;
    }
    setBusy(true);
    setError("");
    try {
      await loginTeacher(email, password);
      router.replace("/(tabs)");
    } catch (err) {
      setError(loginErrorMessage(err, t));
    } finally {
      setBusy(false);
    }
  }

  const fieldStyle = (bad: boolean) => [
    s.input,
    { backgroundColor: c.card, borderColor: bad ? c.danger : c.line },
  ];

  return (
    <LinearGradient colors={[c.dark2, "#050505"]} locations={[0, 0.46]} style={s.fill}>
      <SafeAreaView style={s.fill} edges={["top", "bottom"]}>
        <KeyboardAvoidingView
          style={s.fill}
          behavior={Platform.OS === "ios" ? "padding" : undefined}
        >
          <ScrollView contentContainerStyle={s.login} keyboardShouldPersistTaps="handled">
            <View style={s.top}>
              <View style={[s.brandMark, { backgroundColor: c.card }]}>
                <Text style={[s.crestFallback, { color: c.accent }]}>HC</Text>
              </View>
              <Pressable
                onPress={() => router.push("/language")}
                accessibilityRole="button"
                accessibilityLabel={t("account.language")}
                style={[s.langChip, { backgroundColor: c.darkField }]}
              >
                <Languages size={16} color={c.darkText} />
                <Text style={[s.langChipText, { color: c.darkText }]}>{lang.toUpperCase()}</Text>
              </Pressable>
            </View>

            <Text style={s.title}>
              {mode === "teacher" ? t("login.teacherTitle") : t("login.title")}
            </Text>
            <Text style={[s.lede, { color: c.onDarkDim }]}>
              {mode === "teacher" ? t("login.teacherLede") : t("login.lede")}
            </Text>

            <View style={[s.modeToggle, { backgroundColor: c.darkField }]}>
              {(["parent", "teacher"] as Mode[]).map((m) => {
                const on = mode === m;
                return (
                  <Pressable
                    key={m}
                    onPress={() => switchMode(m)}
                    accessibilityRole="tab"
                    accessibilityState={{ selected: on }}
                    style={[s.modeBtn, on ? { backgroundColor: c.accent } : null]}
                  >
                    <Text style={[s.modeBtnText, { color: on ? "#fff" : c.onDarkDim }]}>
                      {m === "parent" ? t("login.modeParent") : t("login.modeTeacher")}
                    </Text>
                  </Pressable>
                );
              })}
            </View>

            <View style={s.form}>
              {mode === "parent" ? (
                <>
                  <View>
                    <Text style={[s.fieldLabel, { color: c.mist }]}>{t("login.uid")}</Text>
                    <View style={fieldStyle(errorField === "uid")}>
                      <User size={20} color={c.mist} />
                      <TextInput
                        style={[s.textInput, { color: c.ink }]}
                        placeholder={t("login.uidPlaceholder")}
                        placeholderTextColor={c.mist}
                        value={uid}
                        onChangeText={(v) => setUid(v.toUpperCase())}
                        autoCapitalize="characters"
                        autoCorrect={false}
                        textContentType="username"
                        returnKeyType="next"
                      />
                    </View>
                  </View>

                  <View>
                    <Text style={[s.fieldLabel, { color: c.mist }]}>{t("login.pin")}</Text>
                    <View style={fieldStyle(errorField === "pin")}>
                      <Lock size={20} color={c.mist} />
                      <TextInput
                        style={[s.textInput, { color: c.ink }]}
                        placeholder={t("login.pinPlaceholder")}
                        placeholderTextColor={c.mist}
                        value={pin}
                        onChangeText={setPin}
                        secureTextEntry={!showPin}
                        keyboardType="number-pad"
                        maxLength={8}
                        textContentType="password"
                        returnKeyType="go"
                        onSubmitEditing={submitParent}
                      />
                      <Pressable
                        onPress={() => setShowPin((v) => !v)}
                        hitSlop={8}
                        accessibilityRole="button"
                        accessibilityLabel={showPin ? "Hide PIN" : "Show PIN"}
                        accessibilityState={{ selected: showPin }}
                        style={s.inputToggle}
                      >
                        {showPin ? <EyeOff size={20} color={c.mist} /> : <Eye size={20} color={c.mist} />}
                      </Pressable>
                    </View>
                  </View>
                </>
              ) : (
                <>
                  <View>
                    <Text style={[s.fieldLabel, { color: c.mist }]}>{t("login.teacherEmail")}</Text>
                    <View style={fieldStyle(false)}>
                      <User size={20} color={c.mist} />
                      <TextInput
                        style={[s.textInput, { color: c.ink }]}
                        value={email}
                        onChangeText={setEmail}
                        autoCapitalize="none"
                        autoCorrect={false}
                        keyboardType="email-address"
                        textContentType="emailAddress"
                        placeholderTextColor={c.mist}
                        returnKeyType="next"
                      />
                    </View>
                  </View>
                  <View>
                    <Text style={[s.fieldLabel, { color: c.mist }]}>{t("login.teacherPassword")}</Text>
                    <View style={fieldStyle(false)}>
                      <Lock size={20} color={c.mist} />
                      <TextInput
                        style={[s.textInput, { color: c.ink }]}
                        value={password}
                        onChangeText={setPassword}
                        secureTextEntry
                        textContentType="password"
                        placeholderTextColor={c.mist}
                        returnKeyType="go"
                        onSubmitEditing={submitTeacher}
                      />
                    </View>
                  </View>
                </>
              )}

              {error ? (
                <View style={[s.errorBox, { backgroundColor: c.dangerSoft }]}>
                  <Text style={[s.errorText, { color: c.danger }]} accessibilityRole="alert">
                    {error}
                  </Text>
                </View>
              ) : null}

              <PrimaryButton
                label={busy ? t("login.busy") : t("login.submit")}
                busy={busy}
                onPress={mode === "parent" ? submitParent : submitTeacher}
              />
            </View>
          </ScrollView>
        </KeyboardAvoidingView>
      </SafeAreaView>
    </LinearGradient>
  );
}

const s = StyleSheet.create({
  fill: { flex: 1 },
  login: { flexGrow: 1, paddingHorizontal: 24, paddingTop: 24, paddingBottom: 20 },
  top: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 12 },
  brandMark: {
    width: 64,
    height: 64,
    borderRadius: radius.card,
    alignItems: "center",
    justifyContent: "center",
    padding: 8,
  },
  crestFallback: { fontFamily: font.semibold, fontSize: 22 },
  langChip: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    borderRadius: radius.input,
    paddingVertical: 12,
    paddingHorizontal: 16,
  },
  langChipText: { fontFamily: font.semibold, fontSize: 14 },
  title: { fontFamily: font.semibold, fontSize: 32, color: "#fff", lineHeight: 48, marginTop: 32 },
  lede: { fontFamily: font.regular, fontSize: 14, marginTop: 8, lineHeight: 21, maxWidth: 340 },
  modeToggle: { flexDirection: "row", gap: 4, marginTop: 24, padding: 4, borderRadius: radius.input },
  modeBtn: { flex: 1, paddingVertical: 9, borderRadius: radius.input - 4, alignItems: "center" },
  modeBtnText: { fontFamily: font.semibold, fontSize: 13.5 },
  form: { gap: 16, marginTop: 32 },
  fieldLabel: { fontFamily: font.regular, fontSize: 12, lineHeight: 14, marginBottom: 8 },
  input: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    borderWidth: 1,
    borderRadius: radius.input,
    paddingHorizontal: 16,
    height: 52,
  },
  textInput: { flex: 1, fontFamily: font.regular, fontSize: 16, height: "100%" },
  inputToggle: { width: 36, height: 36, alignItems: "center", justifyContent: "center", marginRight: -8 },
  errorBox: { borderRadius: radius.input, paddingVertical: 12, paddingHorizontal: 16 },
  errorText: { fontFamily: font.semibold, fontSize: 14, lineHeight: 21 },
});
