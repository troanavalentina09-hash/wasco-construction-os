import AsyncStorage from "@react-native-async-storage/async-storage";
import Constants from "expo-constants";
import * as Notifications from "expo-notifications";
import { Platform } from "react-native";
import { supabase } from "@/lib/supabase";

const PUSH_TOKEN_KEY = "wasco:expo-push-token";

Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowBanner: true,
    shouldShowList: true,
    shouldPlaySound: false,
    shouldSetBadge: false,
  }),
});

export async function registerNotifications(companyId: string, userId: string) {
  const current = await Notifications.getPermissionsAsync();
  const permission = current.granted ? current : await Notifications.requestPermissionsAsync();
  if (!permission.granted) return { local: false, push: false };

  if (Platform.OS === "android") {
    await Notifications.setNotificationChannelAsync("tasks", {
      name: "Taskuri WASCO",
      importance: Notifications.AndroidImportance.HIGH,
      vibrationPattern: [0, 180, 120, 180],
    });
  }

  const projectId = Constants.easConfig?.projectId ?? Constants.expoConfig?.extra?.eas?.projectId;
  if (!projectId) return { local: true, push: false };

  try {
    const token = (await Notifications.getExpoPushTokenAsync({ projectId })).data;
    const { error } = await supabase.rpc("claim_push_token", {
      p_company_id: companyId,
      p_token: token,
      p_platform: Platform.OS,
      p_device_name: null,
    });
    if (error) throw error;
    await AsyncStorage.setItem(PUSH_TOKEN_KEY, token);
    return { local: true, push: true };
  } catch {
    return { local: true, push: false };
  }
}

export async function unregisterCurrentPushToken(userId: string) {
  try {
    const token = await AsyncStorage.getItem(PUSH_TOKEN_KEY);
    if (!token) return;
    await supabase.rpc("release_push_token", { p_token: token });
    await AsyncStorage.removeItem(PUSH_TOKEN_KEY);
  } catch {
    // Sign-out still needs to work if the network is unavailable.
  }
}

export async function scheduleTaskReminder(title: string, dueDate: string) {
  const when = new Date(`${dueDate}T08:00:00`);
  if (when.getTime() <= Date.now()) return false;
  await Notifications.scheduleNotificationAsync({
    content: { title: "Task WASCO", body: title, data: { url: "/(tabs)/tasks" } },
    trigger: { type: Notifications.SchedulableTriggerInputTypes.DATE, date: when },
  });
  return true;
}
