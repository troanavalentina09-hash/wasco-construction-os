import { useFocusEffect, useRouter } from "expo-router";
import { useCallback, useEffect, useState } from "react";
import { Alert, ScrollView, StyleSheet, Text, View } from "react-native";
import { Button, Chip, Field, Loading } from "@/components/ui";
import { useSession } from "@/context/session-provider";
import { colors } from "@/lib/theme";
import { isOnline, queueReport } from "@/lib/offline";
import { supabase } from "@/lib/supabase";
import type { Project } from "@/lib/types";

export default function Report() {
  const router = useRouter();
  const { context } = useSession();
  const [projects, setProjects] = useState<Project[]>([]);
  const [projectId, setProjectId] = useState("");
  const [weather, setWeather] = useState("");
  const [workers, setWorkers] = useState("0");
  const [progress, setProgress] = useState("");
  const [works, setWorks] = useState("");
  const [blockers, setBlockers] = useState("");
  const [notes, setNotes] = useState("");
  const [signatureName, setSignatureName] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!context || signatureName) return;
    setSignatureName(`${context.firstName} ${context.lastName}`.trim());
  }, [context, signatureName]);

  const load = useCallback(async () => {
    if (!context) return;
    const { data } = await supabase
      .from("projects")
      .select("id,code,name,status,progress,deadline")
      .eq("company_id", context.companyId)
      .neq("status", "archived")
      .order("updated_at", { ascending: false })
      .limit(100);
    const list = (data ?? []) as Project[];
    setProjects(list);
    if (!projectId && list[0]) setProjectId(list[0].id);
  }, [context, projectId]);

  useFocusEffect(useCallback(() => { void load(); }, [load]));
  if (!context) return <Loading />;
  const activeContext = context;

  async function save() {
    if (!projectId) { Alert.alert("Selectează proiectul"); return; }
    setBusy(true);
    const payload = {
      company_id: activeContext.companyId,
      project_id: projectId,
      report_date: new Date().toISOString().slice(0, 10),
      weather: weather.trim() || null,
      workers_count: Math.max(0, Number(workers) || 0),
      progress_percent: progress ? Math.max(0, Math.min(100, Number(progress) || 0)) : null,
      works_performed: works.trim() || null,
      blockers: blockers.trim() || null,
      notes: notes.trim() || null,
      signature_name: signatureName.trim() || null,
      created_by: activeContext.userId,
      submitted_from: "mobile",
    };
    if (await isOnline()) {
      const { error } = await supabase.from("site_reports").insert(payload);
      if (error) { Alert.alert("Eroare", error.message); setBusy(false); return; }
    } else {
      await queueReport(payload);
    }
    setBusy(false);
    Alert.alert(
      "Raport salvat",
      "Dacă ești offline, se va sincroniza automat când revine conexiunea.",
      [{ text: "OK", onPress: () => router.back() }],
    );
  }

  return (
    <ScrollView style={s.page} contentContainerStyle={s.content}>
      <Text style={s.label}>PROIECT</Text>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 7, paddingRight: 15 }}>
        {projects.map((project) => <Chip key={project.id} title={project.name} active={projectId === project.id} onPress={() => setProjectId(project.id)} />)}
      </ScrollView>
      <Field label="Vreme" value={weather} onChangeText={setWeather} placeholder="ex. senin, 28°C" />
      <View style={s.cols}>
        <View style={{ flex: 1 }}><Field label="Nr. muncitori" value={workers} onChangeText={setWorkers} keyboardType="number-pad" /></View>
        <View style={{ flex: 1 }}><Field label="Progres %" value={progress} onChangeText={setProgress} keyboardType="decimal-pad" /></View>
      </View>
      <Field label="Lucrări executate" multiline value={works} onChangeText={setWorks} placeholder="Ce s-a executat astăzi..." />
      <Field label="Blocaje / probleme" multiline value={blockers} onChangeText={setBlockers} placeholder="Întârzieri, lipsuri, neconformități..." />
      <Field label="Observații" multiline value={notes} onChangeText={setNotes} />
      <Field label="Semnat de" value={signatureName} onChangeText={setSignatureName} placeholder="Nume și prenume" />
      <Text style={s.signatureHelp}>Numele este salvat ca semnatar al raportului mobil. Semnătura grafică poate fi atașată ulterior dacă fluxul proiectului o cere.</Text>
      <Button title={busy ? "Se salvează..." : "Salvează raportul"} disabled={busy} onPress={() => void save()} />
    </ScrollView>
  );
}

const s = StyleSheet.create({
  page: { flex: 1, backgroundColor: colors.bg },
  content: { padding: 16, paddingBottom: 60, gap: 13 },
  label: { fontSize: 10, fontWeight: "900", letterSpacing: 1.3, color: colors.muted },
  cols: { flexDirection: "row", gap: 10 },
  signatureHelp: { marginTop: -5, fontSize: 11, lineHeight: 16, color: colors.muted },
});
