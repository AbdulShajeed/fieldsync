import { config } from "./config.js";
import { prisma } from "./db.js";
import { type JobAssignedEvent, jobEvents } from "./events.js";

const EXPO_PUSH_URL = "https://exp.host/--/api/v2/push/send";

/** Sends a push notification through the Expo push service. Failures are logged, not thrown. */
export async function sendPush(to: string, title: string, body: string, data: Record<string, unknown>) {
  try {
    const res = await fetch(EXPO_PUSH_URL, {
      method: "POST",
      headers: { "content-type": "application/json", accept: "application/json" },
      body: JSON.stringify({ to, title, body, data, sound: "default" }),
    });
    if (!res.ok) console.warn(`Push failed with status ${res.status}`);
  } catch (err) {
    console.warn("Push failed:", err);
  }
}

async function onAssigned(e: JobAssignedEvent) {
  const user = await prisma.user.findUnique({ where: { id: e.assigneeId }, select: { pushToken: true } });
  if (!user?.pushToken) return;
  await sendPush(user.pushToken, "New job assigned", e.title, { jobId: e.jobId });
}

export function enablePushNotifications() {
  if (!config.EXPO_PUSH_ENABLED) return;
  jobEvents.on("assigned", (e) => void onAssigned(e));
}
