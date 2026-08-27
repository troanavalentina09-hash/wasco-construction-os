import { Link } from "expo-router";
import { useState } from "react";
import { Alert, Pressable, StyleSheet, Text } from "react-native";
import { Button, Card, H1, Muted, Screen } from "@/components/ui";
import { useSession } from "@/context/session-provider";
import { colors } from "@/lib/theme";
import { syncOffline } from "@/lib/offline";
import { registerNotifications } from "@/lib/notifications";

export default function More() {
  const { context, signOut } = useSession();
  const [busy, setBusy] = useState(false);

  if (!context) {
    return (
      <Screen>
        <H1>WASCO</H1>
        <Muted>Cont fără companie activă.</Muted>
        <Button title="Ieșire" kind="secondary" onPress={() => void signOut()} />
      </Screen>
    );
  }

  const activeContext = context;

  async function sync() {
    setBusy(true);
    try {
      const result = await syncOffline();
      Alert.alert("Sincronizare", `${result.synced} sincronizate · ${result.remaining} rămase`);
    } finally {
      setBusy(false);
    }
  }

  async function notify() {
    const result = await registerNotifications(activeContext.companyId, activeContext.userId);
    Alert.alert(
      "Notificări",
      result.push
        ? "Notificările push sunt activate pe acest dispozitiv."
        : result.local
          ? "Notificările locale sunt active. Push va deveni activ după configurarea build-ului EAS."
          : "Permisiunea nu a fost acordată.",
    );
  }

  return (
    <Screen>
      <H1>Mai mult</H1>
      <Muted>{activeContext.firstName} {activeContext.lastName} · {activeContext.companyName}</Muted>
      <Card>
        <Text style={s.heading}>Operațiuni de teren</Text>
        <Link href="/report" asChild><Pressable style={s.link}><Text style={s.linkT}>Raport zilnic de șantier</Text></Pressable></Link>
        <Link href="/deliveries" asChild><Pressable style={s.link}><Text style={s.linkT}>Livrări & recepții materiale</Text></Pressable></Link>
        <Link href="/vcad" asChild><Pressable style={s.link}><Text style={s.linkT}>V-CAD · planuri și verificare AI</Text></Pressable></Link>
        <Pressable style={s.link} onPress={() => void sync()}><Text style={s.linkT}>{busy ? "Sincronizez..." : "Sincronizare offline"}</Text></Pressable>
        <Pressable style={s.link} onPress={() => void notify()}><Text style={s.linkT}>Activează notificări</Text></Pressable>
      </Card>
      <Card>
        <Text style={s.heading}>Cont</Text>
        <Text style={s.line}>Email: {activeContext.email}</Text>
        <Text style={s.line}>Rol: {activeContext.role}</Text>
        <Text style={s.line}>Funcție: {activeContext.jobTitle || "—"}</Text>
      </Card>
      <Button title="Deconectare" kind="secondary" onPress={() => void signOut()} />
    </Screen>
  );
}

const s = StyleSheet.create({
  heading: { fontSize: 15, fontWeight: "900", color: colors.text, marginBottom: 5 },
  link: { minHeight: 48, borderBottomWidth: 1, borderColor: colors.border, justifyContent: "center" },
  linkT: { fontWeight: "800", color: colors.cyanDark },
  line: { fontSize: 13, color: colors.muted, marginTop: 5 },
});
