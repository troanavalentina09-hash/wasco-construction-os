import * as Notifications from "expo-notifications";
import { useRouter } from "expo-router";
import { useEffect } from "react";
import { AppState } from "react-native";
import { useSession } from "@/context/session-provider";
import { syncOffline } from "@/lib/offline";

export function AppRuntime() {
  const router = useRouter();
  const { session } = useSession();

  useEffect(() => {
    if (!session) return;
    void syncOffline();
    const subscription = AppState.addEventListener("change", (state) => {
      if (state === "active") void syncOffline();
    });
    return () => subscription.remove();
  }, [session]);

  useEffect(() => {
    const subscription = Notifications.addNotificationResponseReceivedListener((response) => {
      const data = response.notification.request.content.data as { taskId?: unknown; url?: unknown };
      if (typeof data.taskId === "string") router.push("/(tabs)/tasks");
      else if (data.url === "/report") router.push("/report");
      else router.push("/(tabs)");
    });
    return () => subscription.remove();
  }, [router]);

  return null;
}
