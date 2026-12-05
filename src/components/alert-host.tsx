/**
 * Renders the class-update banners above whatever screen is showing.
 *
 * Lives beside the Stack rather than inside any one screen, so a notice that
 * lands while the parent is reading a report still surfaces. Tapping a banner
 * opens Class updates, which is also what marks the batch as seen.
 */
import { router, usePathname } from "expo-router";

import { NoticeAlerts } from "@/components/notice-alerts";
import { useI18n } from "@/i18n";
import { useChildData } from "@/lib/child-data";
import { useNotificationBridge } from "@/lib/use-notification-bridge";
import { useSession } from "@/lib/session";
import { getSavedSchoolInfo } from "@/lib/store";

export function AlertHost() {
  const { t } = useI18n();
  const { role, child } = useSession();
  const { alerts, dismissAlert, pushAlert } = useChildData();
  const pathname = usePathname();

  // Mounted before the early returns below: hooks cannot be conditional, and
  // a notification tap must still route when there is nothing on screen.
  useNotificationBridge({ enabled: role !== null, onForeground: pushAlert });

  // Nothing to float over the sign-in screen, and nothing to show a parent
  // who is already reading the list these came from.
  if (role === null || alerts.length === 0) return null;
  if (pathname?.startsWith("/news")) return null;

  const schoolName = getSavedSchoolInfo().name || child?.className || "";

  return (
    <NoticeAlerts
      alerts={alerts}
      schoolName={schoolName}
      nowLabel={t("upcoming.today")}
      dismissLabel={t("common.close")}
      onOpen={(alert) => {
        dismissAlert(alert.id);
        router.push("/news");
      }}
      onDismiss={dismissAlert}
    />
  );
}
