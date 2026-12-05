/**
 * Connects the OS notification layer to the app.
 *
 * Two directions:
 *   * A notification that fires while the app is OPEN has its system banner
 *     suppressed (see the handler in notifications.ts) and is handed to the
 *     in-app banner stack instead, so the parent sees one alert in one style.
 *   * Tapping a notification — from the tray, or from a cold start — opens
 *     Class updates.
 */
import * as Notifications from "expo-notifications";
import { router } from "expo-router";
import { useEffect } from "react";

import type { ClassUpdate } from "./class-updates";

export function useNotificationBridge(opts: {
  enabled: boolean;
  onForeground: (update: ClassUpdate) => void;
}) {
  const { enabled, onForeground } = opts;

  useEffect(() => {
    if (!enabled) return;

    const received = Notifications.addNotificationReceivedListener((n) => {
      const content = n.request.content;
      const data = (content.data ?? {}) as { noticeId?: string };
      onForeground({
        // Prefixed to match selectClassUpdateIds, so the delivered-ledger
        // treats this and a synced notice as the same thing rather than
        // alerting twice for one notice.
        id: data.noticeId ? `notice-${data.noticeId}` : `local-${n.request.identifier}`,
        title: content.title ?? "",
        message: content.body ?? "",
        type: "info",
        kind: "notice",
      });
    });

    const tapped = Notifications.addNotificationResponseReceivedListener(() => {
      router.push("/news");
    });

    // A tap that launched the app from cold has already happened by the time
    // the listener is attached, so the last response is read explicitly.
    let cancelled = false;
    Notifications.getLastNotificationResponseAsync()
      .then((response) => {
        if (!cancelled && response) router.push("/news");
      })
      .catch(() => undefined);

    return () => {
      cancelled = true;
      received.remove();
      tapped.remove();
    };
  }, [enabled, onForeground]);
}
