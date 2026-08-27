import * as DocumentPicker from "expo-document-picker";
import { File } from "expo-file-system";
import { Stack, useRouter } from "expo-router";
import { useEffect, useMemo, useState } from "react";
import { Alert, Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { Button, Card, Chip, Field, H1, Loading, Muted } from "@/components/ui";
import { useSession } from "@/context/session-provider";
import { supabase } from "@/lib/supabase";
import { colors } from "@/lib/theme";
import type { Project } from "@/lib/types";
import { createVcadCloudJob, type MobileCadFile } from "@/lib/vcad-upload";

const MAX_FILE_SIZE = 250 * 1024 * 1024;
const UNITS = [
  { value: "auto", label: "Automat" },
  { value: "mm", label: "mm" },
  { value: "cm", label: "cm" },
  { value: "m", label: "m" },
  { value: "in", label: "inch" },
  { value: "ft", label: "ft" },
] as const;

function supportedCadName(name: string) {
  return /\.(dwg|dxf|zip)$/i.test(name);
}

function displaySize(size: number) {
  return `${(size / 1024 / 1024).toFixed(size >= 10 * 1024 * 1024 ? 0 : 1)} MB`;
}

export default function VcadUpload() {
  const router = useRouter();
  const { context } = useSession();
  const [projects, setProjects] = useState<Project[]>([]);
  const [projectId, setProjectId] = useState("");
  const [revision, setRevision] = useState("0");
  const [unit, setUnit] = useState("auto");
  const [file, setFile] = useState<MobileCadFile | null>(null);
  const [loadingProjects, setLoadingProjects] = useState(true);
  const [busy, setBusy] = useState(false);
  const [progress, setProgress] = useState(0);

  useEffect(() => {
    let alive = true;
    async function loadProjects() {
      if (!context) { setLoadingProjects(false); return; }
      setLoadingProjects(true);
      const { data, error } = await supabase
        .from("projects")
        .select("id,code,name,status,progress,deadline,address,city")
        .eq("company_id", context.companyId)
        .order("updated_at", { ascending: false })
        .limit(50);
      if (!alive) return;
      setLoadingProjects(false);
      if (error) return Alert.alert("V-CAD", error.message);
      const rows = (data ?? []) as Project[];
      setProjects(rows);
      setProjectId((current) => current || rows[0]?.id || "");
    }
    void loadProjects();
    return () => { alive = false; };
  }, [context]);

  const activeProject = useMemo(() => projects.find((project) => project.id === projectId) ?? null, [projects, projectId]);

  async function pickFile() {
    try {
      const result = await DocumentPicker.getDocumentAsync({
        type: "*/*",
        copyToCacheDirectory: true,
        multiple: false,
      });
      if (result.canceled || !result.assets[0]) return;
      const asset = result.assets[0];
      if (!supportedCadName(asset.name)) return Alert.alert("Fișier neacceptat", "Selectează un fișier DWG, DXF sau ZIP.");
      const localFile = new File(asset.uri);
      const size = Number(asset.size ?? localFile.size ?? 0);
      if (!Number.isFinite(size) || size <= 0) return Alert.alert("V-CAD", "Nu pot determina dimensiunea fișierului selectat.");
      if (size > MAX_FILE_SIZE) return Alert.alert("Fișier prea mare", "Dimensiunea maximă pentru un plan CAD este 250 MB.");
      setFile({ uri: asset.uri, name: asset.name, size, mimeType: asset.mimeType });
      setProgress(0);
    } catch (error) {
      Alert.alert("V-CAD", error instanceof Error ? error.message : "Fișierul nu a putut fi deschis.");
    }
  }

  async function start() {
    if (!projectId || !file || busy) return;
    setBusy(true);
    setProgress(0);
    try {
      const created = await createVcadCloudJob({
        projectId,
        file,
        revision,
        drawingUnit: unit === "auto" ? null : unit,
        onProgress: setProgress,
      });
      router.replace({ pathname: "/vcad/[id]", params: { id: created.job.id } });
    } catch (error) {
      Alert.alert("V-CAD Cloud", error instanceof Error ? error.message : "Analiza nu a putut fi pornită.");
    } finally {
      setBusy(false);
    }
  }

  if (!context) return <View style={s.center}><Muted>Cont fără companie activă.</Muted></View>;

  return <>
    <Stack.Screen options={{ title: "V-CAD · Analiză nouă" }} />
    <ScrollView style={s.screen} contentContainerStyle={s.content} keyboardShouldPersistTaps="handled">
      <H1>Analiză V-CAD Cloud</H1>
      <Muted>Încarcă DWG/DXF direct de pe telefon. Fișierul merge securizat în Storage, iar workerul V-CAD îl procesează în cloud fără AutoCAD pe telefon.</Muted>

      <Card>
        <Text style={s.label}>Proiect</Text>
        {loadingProjects ? <Loading label="Încarc proiectele..." /> : projects.length === 0 ? <Muted>Nu există proiecte disponibile.</Muted> : (
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={s.chips}>
            {projects.map((project) => <Chip key={project.id} title={`${project.code} · ${project.name}`} active={project.id === projectId} onPress={() => setProjectId(project.id)} />)}
          </ScrollView>
        )}
        {activeProject ? <Muted>Planul va fi asociat proiectului {activeProject.code} · {activeProject.name}.</Muted> : null}
      </Card>

      <Card>
        <Text style={s.label}>Plan CAD</Text>
        <Pressable disabled={busy} onPress={() => void pickFile()} style={({ pressed }) => [s.filePicker, pressed && { opacity: .7 }]}>
          <Text style={s.filePickerTitle}>{file ? file.name : "Alege DWG / DXF / ZIP"}</Text>
          <Muted>{file ? displaySize(file.size) : "Maximum 250 MB · upload reluabil pe conexiuni mobile"}</Muted>
        </Pressable>
      </Card>

      <Card>
        <Field label="Revizie" value={revision} onChangeText={setRevision} placeholder="0 / R1 / PTh" editable={!busy} />
        <View style={s.spacer} />
        <Text style={s.label}>Unitate desen</Text>
        <View style={s.unitRow}>{UNITS.map((item) => <Chip key={item.value} title={item.label} active={unit === item.value} onPress={() => !busy && setUnit(item.value)} />)}</View>
      </Card>

      {busy ? <Card dark><Text style={s.progressTitle}>Încarc planul în V-CAD Cloud · {Math.round(progress)}%</Text><View style={s.track}><View style={[s.bar, { width: `${Math.max(2, progress)}%` }]} /></View><Text style={s.progressHelp}>După 100%, WASCO creează jobul. Din acel moment procesarea continuă pe worker chiar dacă închizi aplicația.</Text></Card> : null}

      <Button title={busy ? `Upload ${Math.round(progress)}%` : "Pornește analiza în cloud"} onPress={() => void start()} disabled={busy || !projectId || !file} />
      <Muted>Modul Exact cu AutoCAD Core Console rămâne disponibil doar pe PC Windows ca instrument opțional; fluxul standard WASCO este V-CAD Cloud.</Muted>
    </ScrollView>
  </>;
}

const s = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.bg },
  content: { padding: 16, paddingBottom: 90, gap: 14 },
  center: { flex: 1, alignItems: "center", justifyContent: "center", backgroundColor: colors.bg, padding: 24 },
  label: { color: colors.text, fontWeight: "900", fontSize: 13, marginBottom: 8 },
  chips: { gap: 8, paddingVertical: 2 },
  unitRow: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  spacer: { height: 14 },
  filePicker: { minHeight: 82, borderWidth: 1, borderStyle: "dashed", borderColor: colors.cyanDark, borderRadius: 16, padding: 14, justifyContent: "center", gap: 3, backgroundColor: "#ecfeff" },
  filePickerTitle: { color: colors.text, fontSize: 14, fontWeight: "900" },
  progressTitle: { color: "white", fontSize: 14, fontWeight: "900", marginBottom: 10 },
  track: { height: 9, borderRadius: 999, backgroundColor: "#1e293b", overflow: "hidden" },
  bar: { height: "100%", borderRadius: 999, backgroundColor: colors.cyan },
  progressHelp: { color: "#cbd5e1", fontSize: 12, lineHeight: 18, marginTop: 10 },
});
