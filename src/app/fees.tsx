/** Ported from renderFees(). */
import * as Clipboard from "expo-clipboard";
import { router } from "expo-router";
import {
  AlertTriangle,
  Check,
  CheckCircle2,
  Copy,
  IdCard,
  Landmark,
  Receipt,
  ShieldCheck,
} from "lucide-react-native";
import { useState } from "react";
import { ScrollView, StyleSheet, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import { Body, Card, Header, IconButton } from "@/components/ui";
import { useI18n } from "@/i18n";
import { useChildData } from "@/lib/child-data";
import { feeStatusLabel } from "@/lib/labels";
import { useSession } from "@/lib/session";
import { font, radius, useTheme } from "@/theme";

/** Naira, rounded, grouped -- as on the web. */
function money(value: number | null | undefined): string {
  if (value == null) return "—";
  return `₦${Math.round(value).toLocaleString()}`;
}

function PanelRow({ k, v, tone }: { k: string; v: string; tone?: "success" | "warn" | "muted" }) {
  const { c } = useTheme();
  const color = tone === "success" ? c.success : tone === "warn" ? c.warn : tone === "muted" ? c.mist : c.ink;
  return (
    <View style={s.panelRow}>
      <Text style={[s.panelK, { color: c.slate }]}>{k}</Text>
      <Text style={[s.panelV, { color }]}>{v}</Text>
    </View>
  );
}

export default function FeesScreen() {
  const { t } = useI18n();
  const { c } = useTheme();
  const { child } = useSession();
  const { fees: f } = useChildData();
  const [copiedAccount, setCopiedAccount] = useState(false);

  const hasFees = Boolean(f?.hasFees);
  const isCleared = Boolean(f?.isCleared);
  const tone: "muted" | "success" | "warn" = !hasFees ? "muted" : isCleared ? "success" : "warn";
  const toneColor = tone === "success" ? c.success : tone === "warn" ? c.warn : c.mist;

  const childLine = child
    ? t("common.childClass", {
        name: `${child.firstName} ${child.lastName}`,
        className: child.className,
      })
    : undefined;

  async function copyAccountNumber() {
    if (!f?.accountNumber) return;
    await Clipboard.setStringAsync(String(f.accountNumber));
    setCopiedAccount(true);
    setTimeout(() => setCopiedAccount(false), 1800);
  }

  return (
    <SafeAreaView style={[s.fill, { backgroundColor: c.paper }]} edges={["top"]}>
      <ScrollView contentContainerStyle={s.scroll}>
        <Header
          title={t("fees.title")}
          subtitle={childLine}
          onBack={() => router.back()}
          backLabel={t("common.close")}
        />
        <Body>
          <Card>
            <View style={[s.feesHead, { borderBottomColor: c.lineSoft }]}>
              <View style={[s.feesIc, { backgroundColor: c.accentSoft }]}>
                {!hasFees ? (
                  <Receipt size={24} color={toneColor} />
                ) : isCleared ? (
                  <CheckCircle2 size={24} color={toneColor} />
                ) : (
                  <AlertTriangle size={24} color={toneColor} />
                )}
              </View>
              <View style={s.flex1}>
                <Text style={[s.feesTitle, { color: c.ink }]}>
                  {!hasFees
                    ? t("fees.noneTitle")
                    : isCleared
                      ? t("fees.clearedTitle")
                      : t("fees.owedTitle")}
                </Text>
              </View>
            </View>
            <Text style={[s.feesBody, { color: c.slate }]}>
              {!hasFees ? t("fees.noneBody") : isCleared ? t("fees.clearedBody") : t("fees.owedBody")}
            </Text>
            <View style={s.panel}>
              <PanelRow k={t("fees.status")} v={feeStatusLabel(f, t)} tone={tone} />
              {hasFees ? (
                <>
                  <PanelRow k={t("fees.total")} v={money(f.totalAmount)} />
                  <PanelRow k={t("fees.paid")} v={money(f.amountPaid)} tone="success" />
                  <PanelRow
                    k={t("fees.balance")}
                    v={money(f.balance)}
                    tone={f.balance > 0 ? "warn" : "success"}
                  />
                </>
              ) : null}
              <PanelRow k={t("fees.student")} v={`${child?.firstName ?? ""} ${child?.lastName ?? ""}`.trim()} />
              <PanelRow k={t("fees.class")} v={child?.className ?? ""} />
            </View>
            {f?.note ? (
              <View style={[s.noteBox, { backgroundColor: c.chip }]}>
                <Text style={[s.noteK, { color: c.mist }]}>{t("fees.note")}</Text>
                <Text style={[s.noteBody, { color: c.slate }]}>{f.note}</Text>
              </View>
            ) : null}
          </Card>

          {f?.hasPaymentAccount ? (
            <Card>
              <View style={[s.feesHead, { borderBottomColor: c.lineSoft }]}>
                <View style={[s.feesIc, { backgroundColor: c.accentSoft }]}>
                  <Landmark size={24} color={c.accent} />
                </View>
                <View style={s.flex1}>
                  <Text style={[s.feesTitle, { color: c.ink }]}>{t("fees.payTitle")}</Text>
                </View>
              </View>
              <Text style={[s.feesBody, { color: c.slate }]}>{t("fees.payBody")}</Text>
              <View style={s.panel}>
                {f.bankName ? <PanelRow k={t("fees.payBank")} v={f.bankName} /> : null}
                {f.accountName ? <PanelRow k={t("fees.payAccountName")} v={f.accountName} /> : null}
              </View>
              {f.accountNumber ? (
                <View style={[s.uidRow, { borderTopColor: c.lineSoft }]}>
                  <View style={[s.uidIc, { backgroundColor: c.chip }]}>
                    <IdCard size={18} color={c.accent} />
                  </View>
                  <View style={s.flex1}>
                    <Text style={[s.uidK, { color: c.mist }]}>{t("fees.payAccountNumber")}</Text>
                    <Text style={[s.uidV, { color: c.ink }]}>{f.accountNumber}</Text>
                  </View>
                  {copiedAccount ? (
                    <Text style={[s.copied, { color: c.accent }]}>{t("account.copied")}</Text>
                  ) : null}
                  <IconButton
                    onPress={copyAccountNumber}
                    label={copiedAccount ? t("account.copied") : t("fees.copyAccountNumber")}
                  >
                    {copiedAccount ? (
                      <Check size={16} color={c.accent} />
                    ) : (
                      <Copy size={16} color={c.accent} />
                    )}
                  </IconButton>
                </View>
              ) : null}
            </Card>
          ) : null}

          <Card style={s.infoCard}>
            <ShieldCheck size={22} color={c.accent} />
            <View style={s.flex1}>
              <Text style={[s.infoTitle, { color: c.ink }]}>{t("fees.privacyTitle")}</Text>
              <Text style={[s.infoBody, { color: c.mist }]}>{t("fees.privacyBody")}</Text>
            </View>
          </Card>
        </Body>
      </ScrollView>
    </SafeAreaView>
  );
}

const s = StyleSheet.create({
  fill: { flex: 1 },
  scroll: { flexGrow: 1, paddingBottom: 24 },
  flex1: { flex: 1, minWidth: 0 },

  feesHead: { flexDirection: "row", alignItems: "center", gap: 16, paddingBottom: 16, borderBottomWidth: 1 },
  feesIc: { width: 44, height: 44, borderRadius: radius.input, alignItems: "center", justifyContent: "center" },
  feesTitle: { fontFamily: font.semibold, fontSize: 16, lineHeight: 24 },
  feesBody: { fontFamily: font.light, fontSize: 14, lineHeight: 21, marginTop: 16 },

  panel: { marginTop: 16 },
  panelRow: { flexDirection: "row", alignItems: "baseline", justifyContent: "space-between", paddingVertical: 8, gap: 12 },
  panelK: { fontFamily: font.regular, fontSize: 14, lineHeight: 21 },
  panelV: { fontFamily: font.semibold, fontSize: 14, lineHeight: 21, textAlign: "right", flexShrink: 1 },

  noteBox: { marginTop: 16, padding: 12, borderRadius: radius.input },
  noteK: { fontFamily: font.regular, fontSize: 12, marginBottom: 4 },
  noteBody: { fontFamily: font.regular, fontSize: 14, lineHeight: 21 },

  uidRow: { width: "100%", flexDirection: "row", alignItems: "center", gap: 16, marginTop: 16, paddingTop: 16, borderTopWidth: 1 },
  uidIc: { width: 44, height: 44, borderRadius: radius.input, alignItems: "center", justifyContent: "center" },
  uidK: { fontFamily: font.regular, fontSize: 12, lineHeight: 14 },
  uidV: { fontFamily: font.semibold, fontSize: 14, marginTop: 4 },
  copied: { fontFamily: font.semibold, fontSize: 12 },

  infoCard: { flexDirection: "row", alignItems: "flex-start", gap: 14 },
  infoTitle: { fontFamily: font.semibold, fontSize: 14, lineHeight: 21 },
  infoBody: { fontFamily: font.regular, fontSize: 12, lineHeight: 18, marginTop: 2 },
});
