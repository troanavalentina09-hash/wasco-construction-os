import { Redirect, Tabs } from "expo-router";
import { Text, type ColorValue } from "react-native";
import { Loading } from "@/components/ui";
import { useSession } from "@/context/session-provider";
import { colors } from "@/lib/theme";

function TabIcon({ text, color }: { text: string; color: ColorValue }) {
  return <Text style={{ fontWeight: "900", fontSize: 16, color }}>{text}</Text>;
}

export default function TabsLayout() {
  const { session, loading } = useSession();

  if (loading) return <Loading />;
  if (!session) return <Redirect href="/login" />;

  return (
    <Tabs
      screenOptions={{
        headerStyle: { backgroundColor: colors.ink },
        headerTintColor: "#fff",
        headerTitleStyle: { fontWeight: "900" },
        tabBarActiveTintColor: colors.cyanDark,
        tabBarInactiveTintColor: colors.muted,
        tabBarStyle: { height: 68, paddingBottom: 8, paddingTop: 6 },
        tabBarLabelStyle: { fontSize: 10, fontWeight: "800" },
      }}
    >
      <Tabs.Screen name="index" options={{ title: "Șantier", tabBarLabel: "Acasă", tabBarIcon: ({ color }) => <TabIcon text="A" color={color} /> }} />
      <Tabs.Screen name="tasks" options={{ title: "Taskuri", tabBarLabel: "Taskuri", tabBarIcon: ({ color }) => <TabIcon text="T" color={color} /> }} />
      <Tabs.Screen name="camera" options={{ title: "Fotografie", tabBarLabel: "Foto", tabBarIcon: ({ color }) => <TabIcon text="F" color={color} /> }} />
      <Tabs.Screen name="scan" options={{ title: "Scanare QR", tabBarLabel: "Scan", tabBarIcon: ({ color }) => <TabIcon text="Q" color={color} /> }} />
      <Tabs.Screen name="more" options={{ title: "Mai mult", tabBarLabel: "Mai mult", tabBarIcon: ({ color }) => <TabIcon text="M" color={color} /> }} />
    </Tabs>
  );
}
