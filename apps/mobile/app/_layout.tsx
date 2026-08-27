import "react-native-gesture-handler";
import { Stack } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { AppRuntime } from "@/components/app-runtime";
import { SessionProvider } from "@/context/session-provider";
import { colors } from "@/lib/theme";

export default function RootLayout() {
  return (
    <SafeAreaProvider>
      <SessionProvider>
        <AppRuntime />
        <StatusBar style="light" />
        <Stack
          screenOptions={{
            headerStyle: { backgroundColor: colors.ink },
            headerTintColor: "white",
            headerTitleStyle: { fontWeight: "900" },
            contentStyle: { backgroundColor: colors.bg },
          }}
        >
          <Stack.Screen name="index" options={{ headerShown: false }} />
          <Stack.Screen name="login" options={{ headerShown: false }} />
          <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
          <Stack.Screen name="report" options={{ title: "Raport zilnic" }} />
          <Stack.Screen name="deliveries" options={{ title: "Livrări & recepții" }} />
        </Stack>
      </SessionProvider>
    </SafeAreaProvider>
  );
}
