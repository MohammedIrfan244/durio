"use client";

import { LocalNotifications } from "@capacitor/local-notifications";
import { Capacitor } from "@capacitor/core";
import type { RoutineBlock } from "@prisma/client";

const FOCUS_CHANNEL_ID = "focus-routines";

function generateNotificationId(blockId: string, day: number): number {
  let hash = 0;
  const str = `${blockId}_${day}`;
  for (let i = 0; i < str.length; i++) {
    hash = ((hash << 5) - hash + str.charCodeAt(i)) & 0x7fffffff;
  }
  return (hash % 800000) + 100000;
}

const REVIEW_NOTIFICATION_ID = 999999;

export async function initLocalNotificationChannels() {
  if (!Capacitor.isNativePlatform()) return;

  try {
    const perm = await LocalNotifications.checkPermissions();
    if (perm.display !== "granted") {
      await LocalNotifications.requestPermissions();
    }

    if (Capacitor.getPlatform() === "android") {
      await LocalNotifications.createChannel({
        id: FOCUS_CHANNEL_ID,
        name: "Focus Routines and Reviews",
        description: "Exact time reminders for focus routines and daily reflections",
        importance: 5,
        visibility: 1,
        vibration: true,
      });
    }

    LocalNotifications.removeAllListeners();
    LocalNotifications.addListener("localNotificationActionPerformed", (notification) => {
      const url = notification.notification.extra?.url;
      if (url && typeof window !== "undefined") {
        window.location.href = url;
      }
    });
  } catch (error) {
    console.error("Failed to initialize local notification channels:", error);
  }
}

export async function syncRoutineLocalNotifications(
  blocks: RoutineBlock[],
  reviewTime: string = "21:00"
) {
  if (!Capacitor.isNativePlatform()) return;

  try {
    await initLocalNotificationChannels();

    const pending = await LocalNotifications.getPending();
    const routinePendingIds = pending.notifications
      .filter((n) => (n.id >= 100000 && n.id < 900000) || n.id === REVIEW_NOTIFICATION_ID)
      .map((n) => ({ id: n.id }));

    if (routinePendingIds.length > 0) {
      await LocalNotifications.cancel({ notifications: routinePendingIds });
    }

    const notificationsToSchedule = [];

    for (const block of blocks) {
      if (!block.isActive) continue;

      const [h, m] = block.startTime.split(":").map(Number);
      if (isNaN(h) || isNaN(m)) continue;

      const days = block.daysOfWeek || [0, 1, 2, 3, 4, 5, 6];

      for (const day of days) {
        // Capacitor LocalNotifications weekday: 1 = Sunday, 2 = Monday, ... 7 = Saturday
        const weekday = ((day % 7) + 1) as 1 | 2 | 3 | 4 | 5 | 6 | 7;
        const id = generateNotificationId(block.id, day);

        notificationsToSchedule.push({
          id,
          title: `Focus Routine: ${block.title}`,
          body: `Time for your ${block.title} session (${block.startTime} - ${block.endTime}). Energy level: ${block.energyLevel}.`,
          channelId: FOCUS_CHANNEL_ID,
          schedule: {
            on: {
              weekday,
              hour: h,
              minute: m,
            },
            every: "week" as const,
            allowWhileIdle: true,
          },
          extra: {
            url: "/focus",
            routineBlockId: block.id,
          },
        });
      }
    }

    const [rh, rm] = reviewTime.split(":").map(Number);
    if (!isNaN(rh) && !isNaN(rm)) {
      notificationsToSchedule.push({
        id: REVIEW_NOTIFICATION_ID,
        title: "End of Day Review",
        body: "Reflect on your focus sessions and claim your flow points.",
        channelId: FOCUS_CHANNEL_ID,
        schedule: {
          on: {
            hour: rh,
            minute: rm,
          },
          every: "day" as const,
          allowWhileIdle: true,
        },
        extra: {
          url: "/focus",
        },
      });
    }

    if (notificationsToSchedule.length > 0) {
      await LocalNotifications.schedule({
        notifications: notificationsToSchedule,
      });
    }
  } catch (error) {
    console.error("Failed to sync routine local notifications:", error);
  }
}
