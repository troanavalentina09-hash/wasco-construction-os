import * as Location from "expo-location";
import { Link, useFocusEffect } from "expo-router";
import { useCallback, useState } from "react";
import { Alert, Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { Button, Card, H1, Muted } from "@/components/ui";
import { useSession } from "@/context/session-provider";
import { colors } from "@/lib/theme";
import { offlineCount, isOnline, queueAttendance, syncOffline } from "@/lib/offline";
import { supabase } from "@/lib/supabase";
import type { Project, Task } from "@/lib/types";

type Stats = { mine: number; today: number; overdue: number };

export default function Home() {
  const { context } = useSession();
  const [project, setProject] = useState<Project | null>(null);
  const [stats, setStats] = useState<Stats>({ mine: 0, today: 0, overdue: 0 });
  const [lastEvent, setLastEvent] = useState<string | null>(null);
  const [queued, setQueued] = useState(0);
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    if (!context) return;
    const today = new Date().toISOString().slice(0, 10);
    const [{ data: projects }, { data: tasks }, { data: attendance }] = await Promise.all([
      supabase.from("projects").select("id,code,name,status,progress,deadline,address,city").eq("company_id", context.companyId).in("status", ["preparation", "in_progress", "suspended"]).order("updated_at", { ascending: false }).limit(1),
      supabase.from("tasks").select("id,due_date,assignee_user_id,status").eq("company_id", context.companyId).neq("status", "done").neq("status", "not_applicable").limit(1500),
      supabase.from("attendance_entries").select("event_type,occurred_at").eq("company_id", context.companyId).eq("user_id", context.userId).order("occurred_at", { ascending: false }).limit(1).maybeSingle(),
    ]);
    const rows = (tasks ?? []) as Pick<Task, "due_date" | "assignee_user_id" | "status">[];
    setProject((projects?.[0] as Project | undefined) ?? null);
    setStats({
      mine: rows.filter((task) => task.assignee_user_id === context.userId).length,
      today: rows.filter((task) => task.due_date === today).length,
      overdue: rows.filter((task) => !!task.due_date && task.due_date < today).length,
    });
    setLastEvent(attendance?.event_type ?? null);
    setQueued(await offlineCount());
  }, [context]);

  useFocusEffect(useCallback(() => { void syncOffline().finally(load); }, [load]));

  if (!context) {
    return (
      <View style={s.center}>
        <Text style={s.title}>Contul nu este asociat unei companii.</Text>
        <Muted>Intră mai întâi în WASCO Web și finalizează onboarding-ul.</Muted>
      </View>
    );
  }

  const activeContext = context;

  async function attendance() {
    if (!project) {
      Alert.alert("Nu există proiect activ");
      return;
    }

    setBusy(true);
    let latitude: number | null = null;
    let longitude: number | null = null;
    try {
      const permission = await Location.requestForegroundPermissionsAsync();
      if (permission.granted) {
        const location = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced });
        latitude = location.coords.latitude;
        longitude = location.coords.longitude;
      }
    } catch {
      // Pontajul rămâne disponibil și fără locație.
    }

    const payload = {
      company_id: activeContext.companyId,
      project_id: project.id,
      user_id: activeContext.userId,
      event_type: lastEvent === "check_in" ? "check_out" : "check_in",
      occurred_at: new Date().toISOString(),
      latitude,
      longitude,
    };

    try {
      if (await isOnline()) {
        const { error } = await supabase.from("attendance_entries").insert(payload);
        if (error) Alert.alert("Eroare", error.message);
        else setLastEvent(payload.event_type);
      } else {
        await queueAttendance(payload);
        setLastEvent(payload.event_type);
        setQueued(await offlineCount());
      }
    } finally {
      setBusy(false);
    }
  }

  return (
    <ScrollView style={s.screen} contentContainerStyle={s.content}>
      <View style={s.hello}>
        <Text style={s.kicker}>MOD ȘANTIER</Text>
        <H1>{activeContext.firstName ? `Bună, ${activeContext.firstName}` : "Bună"}</H1>
        <Muted>{activeContext.companyName}</Muted>
      </View>
      <Card dark>
        <Text style={s.darkKicker}>PROIECT ACTIV</Text>
        <Text style={s.project}>{project?.name ?? "Niciun proiect activ"}</Text>
        {project ? (
          <>
            <Text style={s.darkMuted}>{project.code} · termen {project.deadline ?? "—"}</Text>
            <View style={s.progress}><View style={[s.progressIn, { width: `${Math.max(0, Math.min(100, Number(project.progress ?? 0)))}%` }]} /></View>
            <Text style={s.percent}>{Number(project.progress ?? 0)}%</Text>
          </>
        ) : null}
      </Card>
      <View style={s.grid}>
        <Stat n={stats.mine} label="Taskurile mele" />
        <Stat n={stats.today} label="Scad azi" />
        <Stat n={stats.overdue} label="Întârziate" tone="red" />
        <Stat n={queued} label="Offline în așteptare" tone="amber" />
      </View>
      <Button title={busy ? "Se salvează..." : lastEvent === "check_in" ? "Ieșire din șantier" : "Intrare în șantier"} disabled={busy || !project} onPress={() => void attendance()} />
      <Text style={s.section}>Acțiuni rapide</Text>
      <View style={s.actions}>
        <Quick href="/(tabs)/camera" title="Fotografie șantier" code="F" />
        <Quick href="/report" title="Raport zilnic" code="R" />
        <Quick href="/(tabs)/scan" title="Scanează echipament" code="Q" />
        <Quick href="/(tabs)/tasks" title="Taskurile mele" code="T" />
      </View>
      <Pressable
        onPress={() => void syncOffline().then((result) => {
          setQueued(result.remaining);
          Alert.alert("Sincronizare", `${result.synced} operațiuni sincronizate. ${result.remaining} rămase.`);
        })}
        style={s.sync}
      >
        <Text style={s.syncText}>Sincronizează acum</Text>
      </Pressable>
    </ScrollView>
  );
}

function Stat({ n, label, tone }: { n: number; label: string; tone?: string }) {
  return <View style={s.stat}><Text style={[s.statN, tone === "red" && { color: colors.red }, tone === "amber" && { color: colors.amber }]}>{n}</Text><Text style={s.statLabel}>{label}</Text></View>;
}

function Quick({ href, title, code }: { href: any; title: string; code: string }) {
  return <Link href={href} asChild><Pressable style={s.quick}><Text style={s.quickCode}>{code}</Text><Text style={s.quickText}>{title}</Text></Pressable></Link>;
}

const s = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.bg },
  content: { padding: 16, paddingBottom: 100, gap: 14 },
  hello: { gap: 2 },
  kicker: { fontSize: 11, fontWeight: "900", letterSpacing: 2, color: colors.cyanDark },
  darkKicker: { fontSize: 10, fontWeight: "900", letterSpacing: 1.6, color: colors.cyan },
  project: { fontSize: 24, fontWeight: "900", color: "white", marginTop: 5 },
  darkMuted: { fontSize: 12, color: "#94a3b8", marginTop: 5 },
  progress: { height: 7, borderRadius: 8, backgroundColor: colors.ink2, overflow: "hidden", marginTop: 15 },
  progressIn: { height: "100%", backgroundColor: colors.cyan },
  percent: { color: colors.cyan, fontWeight: "900", fontSize: 18, marginTop: 8 },
  grid: { flexDirection: "row", flexWrap: "wrap", gap: 10 },
  stat: { width: "48%", backgroundColor: "white", borderWidth: 1, borderColor: colors.border, borderRadius: 18, padding: 14 },
  statN: { fontSize: 25, fontWeight: "900", color: colors.text },
  statLabel: { marginTop: 3, fontSize: 11, fontWeight: "800", color: colors.muted },
  section: { fontSize: 18, fontWeight: "900", color: colors.text, marginTop: 4 },
  actions: { flexDirection: "row", flexWrap: "wrap", gap: 10 },
  quick: { width: "48%", minHeight: 112, borderRadius: 20, backgroundColor: "white", borderWidth: 1, borderColor: colors.border, padding: 14, justifyContent: "space-between" },
  quickCode: { width: 32, height: 32, borderRadius: 10, textAlign: "center", textAlignVertical: "center", backgroundColor: "#cffafe", fontWeight: "900", color: colors.cyanDark },
  quickText: { fontWeight: "900", fontSize: 14, color: colors.text },
  sync: { height: 48, alignItems: "center", justifyContent: "center" },
  syncText: { fontWeight: "900", color: colors.cyanDark },
  center: { flex: 1, padding: 30, alignItems: "center", justifyContent: "center", gap: 10, backgroundColor: colors.bg },
  title: { fontWeight: "900", fontSize: 18, color: colors.text, textAlign: "center" },
});
