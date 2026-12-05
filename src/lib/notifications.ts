/**
 * OS-level notifications for school notices.
 *
 * The other half of this feature lives in class-updates.ts, which raises an
 * in-app banner when something lands during a sync. This file handles the case
 * that one cannot: a reminder that must fire when the app is closed.
 *
 * Ported from parent-app/src/notifications.ts (Capacitor LocalNotifications).
 * Three things differ in expo-notifications and are easy to get wrong:
 *
 *   * Identifiers are assigned BY the system and returned as strings. The old
 *     build supplied its own 32-bit int so a re-schedule would replace in
 *     place; here the equivalent is to cancel everything and re-plan, which is
 *     also what makes a withdrawn or edited notice take effect.
 *   * Foreground behaviour is ours to choose. The OS banner is suppressed
 *     while the app is open and the notification is handed to the in-app
 *     banner instead, so a parent sees exactly one alert, in the app's style.
 *   * Triggers are tagged objects (SchedulableTriggerInputTypes.DATE), not a
 *     bare date.
 *
 * Local notifications still work in Expo Go; only remote push needs a
 * development build (SDK 53+).
 */
import * as Notifications from "expo-notifications";
import { Platform } from "react-native";

import { planScheduledNotices } from "./notification-plan";
import { selectNotices, type ParentNotice } from "./store";

const CHANNEL_ID = "school-notices";

/**
 * Suppress the system banner while the app is in the foreground. A notice that
 * fires right now is surfaced by the in-app banner instead (see
 * useNotificationBridge), which keeps one consistent look and avoids showing
 * the parent the same message twice. It still lands in the notification list.
 */
Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldPlaySound: false,
    shouldSetBadge: false,
    shouldShowBanner: false,
    shouldShowList: true,
  }),
});

/** Android needs a channel before anything can be posted to it. */
async function ensureChannel(): Promise<void> {
  if (Platform.OS !== "android") return;
  try {
    await Notifications.setNotificationChannelAsync(CHANNEL_ID, {
      name: "School notices",
      description: "Reminders and messages from your child's school",
      importance: Notifications.AndroidImportance.HIGH, // heads-up
      vibrationPattern: [0, 250, 250, 250],
    });
  } catch {
    // Channel creation is best effort; scheduling still works without it.
  }
}

/**
 * Asks once, then remembers the answer. Never re-prompts a parent who has
 * said no -- the OS would ignore it anyway, and the app has the in-app banner
 * as a fallback.
 */
export async function ensureNotificationPermission(): Promise<boolean> {
  try {
    const current = await Notifications.getPermissionsAsync();
    if (current.granted) {
      await ensureChannel();
      return true;
    }
    if (!current.canAskAgain) return false;

    const asked = await Notifications.requestPermissionsAsync({
      ios: { allowAlert: true, allowBadge: false, allowSound: true },
    });
    if (asked.granted) {
      await ensureChannel();
      return true;
    }
    return false;
  } catch {
    // Module unavailable (web, or a build without it).
    return false;
  }
}

/**
 * Rebuilds the phone's schedule from whatever the feed currently holds.
 *
 * Cancel-then-reschedule is deliberate: it is the only way a notice the school
 * withdrew or re-dated stops firing, since the identifiers are the system's
 * rather than ours. Returns how many reminders are now queued.
 */
export async function syncScheduledNotices(classId?: string, arm?: string): Promise<number> {
  if (!(await ensureNotificationPermission())) return 0;

  let notices: ParentNotice[] = [];
  try {
    notices = selectNotices(classId, arm);
  } catch {
    return 0;
  }

  const plan = planScheduledNotices(notices);

  try {
    await Notifications.cancelAllScheduledNotificationsAsync();
  } catch {
    // Nothing pending, or the module is unavailable.
  }

  if (plan.length === 0) return 0;

  let queued = 0;
  for (const item of plan) {
    try {
      await Notifications.scheduleNotificationAsync({
        content: {
          title: item.title,
          body: item.body,
          // Read back by the tap handler to open the right screen.
          data: { noticeId: item.noticeId, kind: "notice" },
        },
        trigger: {
          type: Notifications.SchedulableTriggerInputTypes.DATE,
          date: item.at,
          ...(Platform.OS === "android" ? { channelId: CHANNEL_ID } : {}),
        },
      });
      queued += 1;
    } catch (err) {
      // One bad date must not cost the whole schedule.
      console.warn("Could not schedule a school notice:", err);
    }
  }
  return queued;
}

/** Clears the queue — used when signing out, so another parent's phone is clean. */
export async function cancelAllScheduledNotices(): Promise<void> {
  try {
    await Notifications.cancelAllScheduledNotificationsAsync();
  } catch {
    // nothing to do
  }
}
