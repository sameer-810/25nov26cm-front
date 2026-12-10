// Native notifications for when the app is in the background or closed. The server sends Expo push
// messages (backend utils/push.js) on three Android channels, each with its own sound file
// (assets/sounds, bundled by the expo-notifications plugin in app.json):
//   normal   - notify.wav, 2 s
//   reminder - reminder.wav, 5 s (lead and fee reminders)
//   ticket   - ticket.wav, 15 s, highest importance (a ticket assigned to you)
// OS limits: a notification sound plays once; neither Android nor iOS lets an app loop it until the
// person reacts while the app is closed (iOS also caps it at 30 s). The repeating alert runs in the
// app's page while it is open (web AlertCenter), and the page plays all sounds in the foreground,
// so foreground pushes show a banner without a second sound.
import { Platform } from "react-native";
import * as Device from "expo-device";
import * as Notifications from "expo-notifications";
import Constants from "expo-constants";

export const TICKET_CATEGORY = "ticket";

Notifications.setNotificationHandler({
  handleNotification: async () => ({ shouldShowBanner: true, shouldShowList: true, shouldPlaySound: false, shouldSetBadge: false }),
});

async function setUpChannels() {
  if (Platform.OS !== "android") return;
  await Notifications.setNotificationChannelAsync("normal", {
    name: "Notifications", importance: Notifications.AndroidImportance.DEFAULT, sound: "notify.wav",
  });
  await Notifications.setNotificationChannelAsync("reminder", {
    name: "Lead and fee reminders", importance: Notifications.AndroidImportance.HIGH, sound: "reminder.wav", vibrationPattern: [0, 400, 200, 400],
  });
  await Notifications.setNotificationChannelAsync("ticket", {
    name: "Tickets assigned to me", importance: Notifications.AndroidImportance.MAX, sound: "ticket.wav",
    vibrationPattern: [0, 800, 300, 800, 300, 800], lockscreenVisibility: Notifications.AndroidNotificationVisibility.PUBLIC,
  });
}

// "Open ticket" brings the app to the ticket, which acknowledges the alert on the server. Acknowledging
// needs the signed-in session, which lives in the page, so both actions open the app.
async function setUpActions() {
  await Notifications.setNotificationCategoryAsync(TICKET_CATEGORY, [
    { identifier: "open", buttonTitle: "Open ticket", options: { opensAppToForeground: true } },
    { identifier: "ack", buttonTitle: "Acknowledge", options: { opensAppToForeground: true } },
  ]);
}

// Asks permission once and returns this phone's Expo push token, or null when push isn't possible
// (simulator, permission refused, or push credentials not set up for this build).
export async function registerForPush(): Promise<{ token: string; platform: string } | null> {
  try {
    await setUpChannels();
    await setUpActions();
    if (!Device.isDevice) return null;
    let { status } = await Notifications.getPermissionsAsync();
    if (status !== "granted") ({ status } = await Notifications.requestPermissionsAsync());
    if (status !== "granted") return null;
    const projectId = Constants.expoConfig?.extra?.eas?.projectId ?? Constants.easConfig?.projectId;
    const { data } = await Notifications.getExpoPushTokenAsync({ projectId });
    return { token: data, platform: Platform.OS };
  } catch (err) {
    console.warn("Push registration failed", err);
    return null;
  }
}

// The page path a tapped notification should open (sent by the server in data.url).
export const pathOf = (response: Notifications.NotificationResponse | null): string | null => {
  const url = response?.notification.request.content.data?.url;
  return typeof url === "string" && url.startsWith("/") ? url : null;
};
