/**
 * Small label helpers lifted out of App.tsx so screens and the tab bar word
 * things identically. They take `t`/`fmt` rather than reaching for a context,
 * which keeps them plain functions and testable.
 */

export function initials(c: { firstName?: string; lastName?: string } | null | undefined): string {
  return `${c?.firstName?.[0] ?? ""}${c?.lastName?.[0] ?? ""}`.toUpperCase() || "?";
}

export function feeStatusLabel(f: any, t: (k: any) => string): string {
  // No fee has been raised for this student yet -- saying "Paid" was a lie.
  if (!f?.hasFees) return t("fees.status.none");
  if (f.isCleared) return t("fees.status.paid");
  return f.status === "partial" ? t("fees.status.partial") : t("fees.status.unpaid");
}

export function syncLabel(
  opts: { syncing: boolean; syncError: boolean; lastSyncedAt: string | null },
  t: (k: any, vars?: any) => string,
  fmt: { time: (s: string) => string; shortDate: (s: string) => string }
): string {
  if (opts.syncing) return t("common.syncing");
  if (opts.syncError) return t("common.syncFailed");
  if (!opts.lastSyncedAt) return t("common.syncedNever");
  const sameDay = new Date(opts.lastSyncedAt).toDateString() === new Date().toDateString();
  const when = sameDay
    ? fmt.time(opts.lastSyncedAt)
    : `${fmt.shortDate(opts.lastSyncedAt)}, ${fmt.time(opts.lastSyncedAt)}`;
  return t("common.syncedAt", { time: when });
}

export function greetingKey(d = new Date()): "home.morning" | "home.afternoon" | "home.evening" {
  const h = d.getHours();
  return h < 12 ? "home.morning" : h < 17 ? "home.afternoon" : "home.evening";
}
