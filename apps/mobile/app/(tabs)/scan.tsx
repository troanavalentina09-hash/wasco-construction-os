import { CameraView, type BarcodeScanningResult, useCameraPermissions } from "expo-camera";
import { useFocusEffect } from "expo-router";
import { useCallback, useState } from "react";
import { Alert, ScrollView, StyleSheet, Text, TextInput, View } from "react-native";
import { Button, Card, Chip, Field, Loading } from "@/components/ui";
import { useSession } from "@/context/session-provider";
import { colors } from "@/lib/theme";
import { supabase } from "@/lib/supabase";
import type { Project, ProjectAsset } from "@/lib/types";

export default function Scan() {
  const { context } = useSession();
  const [permission, requestPermission] = useCameraPermissions();
  const [paused, setPaused] = useState(false);
  const [code, setCode] = useState("");
  const [asset, setAsset] = useState<ProjectAsset | null>(null);
  const [projects, setProjects] = useState<Project[]>([]);
  const [projectId, setProjectId] = useState("");
  const [name, setName] = useState("");
  const [model, setModel] = useState("");
  const [serial, setSerial] = useState("");
  const [location, setLocation] = useState("");

  const loadProjects = useCallback(async () => {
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

  useFocusEffect(useCallback(() => { void loadProjects(); }, [loadProjects]));

  if (!context || !permission) return <Loading />;
  if (!permission.granted) {
    return (
      <View style={s.permission}>
        <Text style={s.title}>Permite camera pentru QR</Text>
        <Button title="Permite camera" onPress={() => void requestPermission()} />
      </View>
    );
  }

  const activeContext = context;

  async function lookup(value: string) {
    const normalized = value.trim();
    if (!normalized) return;
    setCode(normalized);
    setPaused(true);
    const { data, error } = await supabase
      .from("project_assets")
      .select("id,project_id,qr_code,asset_type,name,manufacturer,model,serial_number,location,status,notes")
      .eq("company_id", activeContext.companyId)
      .eq("qr_code", normalized)
      .maybeSingle();
    if (error) Alert.alert("Scanare", error.message);
    setAsset((data as ProjectAsset | null) ?? null);
  }

  function scanned(result: BarcodeScanningResult) {
    if (!paused) void lookup(result.data);
  }

  async function register() {
    if (!code || !projectId || !name.trim()) {
      Alert.alert("Completează proiectul și numele echipamentului");
      return;
    }
    const { data, error } = await supabase
      .from("project_assets")
      .insert({
        company_id: activeContext.companyId,
        project_id: projectId,
        qr_code: code.trim(),
        asset_type: "equipment",
        name: name.trim(),
        model: model.trim() || null,
        serial_number: serial.trim() || null,
        location: location.trim() || null,
        created_by: activeContext.userId,
      })
      .select("id,project_id,qr_code,asset_type,name,manufacturer,model,serial_number,location,status,notes")
      .single();

    if (error) Alert.alert("Eroare", error.message);
    else {
      setAsset(data as ProjectAsset);
      Alert.alert("Înregistrat", "Echipamentul este acum în WASCO.");
    }
  }

  return (
    <ScrollView style={s.page} contentContainerStyle={s.content}>
      <CameraView style={s.camera} barcodeScannerSettings={{ barcodeTypes: ["qr"] }} onBarcodeScanned={paused ? undefined : scanned} />
      <TextInput value={code} onChangeText={setCode} placeholder="Cod QR manual" placeholderTextColor="#94a3b8" style={s.input} />
      <View style={s.buttons}>
        <Button title="Caută" onPress={() => void lookup(code)} />
        <Button title="Scanează din nou" kind="secondary" onPress={() => { setPaused(false); setAsset(null); setCode(""); }} />
      </View>
      {asset ? (
        <Card>
          <Text style={s.assetType}>{asset.asset_type.toUpperCase()}</Text>
          <Text style={s.assetName}>{asset.name}</Text>
          <Text style={s.line}>Model: {asset.model ?? "—"}</Text>
          <Text style={s.line}>Serie: {asset.serial_number ?? "—"}</Text>
          <Text style={s.line}>Locație: {asset.location ?? "—"}</Text>
          <Text style={s.status}>{asset.status}</Text>
        </Card>
      ) : paused && code ? (
        <Card>
          <Text style={s.assetName}>Cod nou</Text>
          <Text style={s.line}>Nu există încă în registrul de echipamente. Îl poți înregistra acum.</Text>
          <Text style={s.label}>PROIECT</Text>
          <ScrollView horizontal contentContainerStyle={{ gap: 7 }}>
            {projects.map((project) => <Chip key={project.id} title={project.name} active={projectId === project.id} onPress={() => setProjectId(project.id)} />)}
          </ScrollView>
          <Field label="Denumire" value={name} onChangeText={setName} />
          <Field label="Model" value={model} onChangeText={setModel} />
          <Field label="Serie" value={serial} onChangeText={setSerial} />
          <Field label="Locație" value={location} onChangeText={setLocation} />
          <Button title="Înregistrează echipamentul" onPress={() => void register()} />
        </Card>
      ) : null}
    </ScrollView>
  );
}

const s = StyleSheet.create({
  page: { flex: 1, backgroundColor: colors.bg },
  content: { padding: 12, paddingBottom: 95, gap: 10 },
  camera: { height: 360, borderRadius: 22, overflow: "hidden" },
  input: { height: 48, borderRadius: 14, borderWidth: 1, borderColor: colors.border, backgroundColor: "white", paddingHorizontal: 14, color: colors.text },
  buttons: { flexDirection: "row", gap: 8 },
  permission: { flex: 1, alignItems: "center", justifyContent: "center", padding: 30, gap: 14, backgroundColor: colors.bg },
  title: { fontSize: 21, fontWeight: "900", color: colors.text },
  assetType: { fontSize: 10, fontWeight: "900", color: colors.cyanDark, letterSpacing: 1.2 },
  assetName: { fontSize: 20, fontWeight: "900", color: colors.text, marginBottom: 6 },
  line: { fontSize: 13, color: colors.muted, marginVertical: 2 },
  status: { alignSelf: "flex-start", marginTop: 10, borderRadius: 999, backgroundColor: "#d1fae5", color: colors.green, fontWeight: "900", fontSize: 11, paddingHorizontal: 10, paddingVertical: 5, overflow: "hidden" },
  label: { fontSize: 10, fontWeight: "900", letterSpacing: 1.2, color: colors.muted, marginTop: 8 },
});
