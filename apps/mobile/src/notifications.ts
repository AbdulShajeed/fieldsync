import Constants from "expo-constants";
import * as Device from "expo-device";
import * as Notifications from "expo-notifications";
import { router } from "expo-router";
import { Platform } from "react-native";
import { api } from "@/lib/api";

Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowBanner: true,
    shouldShowList: true,
    shouldPlaySound: false,
    shouldSetBadge: false,
  }),
});

/**
 * Asks for permission and sends this device's Expo push token to the API.
 * Push needs a physical device and an Expo project id (set by `eas init`),
 * so this quietly does nothing when either is missing.
 */
export async function registerForPushNotifications(): Promise<string | null> {
  if (!Device.isDevice) return null;

  if (Platform.OS === "android") {
    await Notifications.setNotificationChannelAsync("jobs", {
      name: "Job updates",
      importance: Notifications.AndroidImportance.HIGH,
    });
  }

  const existing = await Notifications.getPermissionsAsync();
  const status = existing.granted ? existing.status : (await Notifications.requestPermissionsAsync()).status;
  if (status !== "granted") return null;

  const projectId = Constants.expoConfig?.extra?.eas?.projectId as string | undefined;
  if (!projectId) {
    console.info("Push notifications are off: no EAS project id in app config.");
    return null;
  }

  try {
    const { data: token } = await Notifications.getExpoPushTokenAsync({ projectId });
    await api("/me/push-token", { method: "PUT", body: { token } });
    return token;
  } catch (err) {
    console.warn("Could not register for push notifications", err);
    return null;
  }
}

export async function unregisterPushToken() {
  await api("/me/push-token", { method: "PUT", body: { token: null } }).catch(() => undefined);
}

/** Opens the job when the user taps a "New job assigned" notification. */
export function listenForNotificationTaps(): () => void {
  const sub = Notifications.addNotificationResponseReceivedListener((response) => {
    const jobId = response.notification.request.content.data?.jobId;
    if (typeof jobId === "string") router.push(`/jobs/${jobId}`);
  });
  return () => sub.remove();
}
