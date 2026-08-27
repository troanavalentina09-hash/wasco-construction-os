import { CameraView, useCameraPermissions } from "expo-camera";
import * as Location from "expo-location";
import { useFocusEffect } from "expo-router";
import { useCallback, useRef, useState } from "react";
import { Alert, Image, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from "react-native";
import { Button, Chip, Loading } from "@/components/ui";
import { useSession } from "@/context/session-provider";
import { colors } from "@/lib/theme";
import { offlineCount, uploadOrQueuePhoto } from "@/lib/offline";
import { supabase } from "@/lib/supabase";
import type { Project, Task } from "@/lib/types";

export default function CameraScreen() {
  const { context } = useSession();
  const [permission, requestPermission] = useCameraPermissions();
  const ref = useRef<CameraView | null>(null);
  const [projects, setProjects] = useState<Project[]>([]);
  const [tasks, setTasks] = useState<Task[]>([]);
  const [projectId, setProjectId] = useState("");
  const [taskId, setTaskId] = useState("");
  const [caption, setCaption] = useState("");
  const [photo, setPhoto] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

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

  useFocusEffect(useCallback(() => {
    if (!context || !projectId) {
      setTasks([]);
      return;
    }
    void supabase
      .from("tasks")
      .select("id,company_id,project_id,title,description,status,priority,progress,start_date,due_date,specialty,phase,work_package,assignee_user_id")
      .eq("company_id", context.companyId)
      .eq("project_id", projectId)
      .neq("status", "done")
      .neq("status", "not_applicable")
      .limit(500)
      .then(({ data }) => setTasks((data ?? []) as Task[]));
  }, [context, projectId]));

  if (!context) return <Loading />;
  if (!permission) return <Loading label="Verific permisiunea camerei..." />;
  if (!permission.granted) {
    return (
      <View style={s.permission}>
        <Text style={s.pTitle}>Camera este necesară</Text>
        <Text style={s.pHelp}>Pentru poze de șantier și atașarea dovezilor la taskuri.</Text>
        <Button title="Permite camera" onPress={() => void requestPermission()} />
      </View>
    );
  }

  const activeContext = context;

  async function take() {
    const result = await ref.current?.takePictureAsync({ quality: 0.72, skipProcessing: false });
    if (result?.uri) setPhoto(result.uri);
  }

  async function save() {
    if (!photo || !projectId) return;
    setBusy(true);
    let latitude: number | null = null;
    let longitude: number | null = null;

    try {
      const permissionResult = await Location.requestForegroundPermissionsAsync();
      if (permissionResult.granted) {
        const location = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced });
        latitude = location.coords.latitude;
        longitude = location.coords.longitude;
      }
    } catch {
      // Locația este opțională pentru fotografie.
    }

    const now = Date.now();
    const fileName = `wasco-${now}.jpg`;
    const storagePath = `${activeContext.companyId}/${projectId}/${new Date().toISOString().slice(0, 7)}/${now}-${Math.random().toString(36).slice(2)}.jpg`;

    try {
      await uploadOrQueuePhoto({
        sourceUri: photo,
        companyId: activeContext.companyId,
        projectId,
        taskId: taskId || null,
        caption: caption.trim() || null,
        latitude,
        longitude,
        storagePath,
        fileName,
        uploadedBy: activeContext.userId,
      });
      const queued = await offlineCount();
      Alert.alert(
        "Fotografie salvată",
        queued
          ? `Există ${queued} operațiuni în așteptare pentru sincronizare.`
          : "Fotografia a fost încărcată în proiect.",
      );
      setPhoto(null);
      setCaption("");
      setTaskId("");
    } catch (error) {
      Alert.alert("Eroare", error instanceof Error ? error.message : "Fotografia nu a putut fi salvată");
    } finally {
      setBusy(false);
    }
  }

  return (
    <ScrollView style={s.page} contentContainerStyle={s.content}>
      <Text style={s.label}>PROIECT</Text>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={s.row}>
        {projects.map((project) => (
          <Chip
            key={project.id}
            title={project.name}
            active={projectId === project.id}
            onPress={() => { setProjectId(project.id); setTaskId(""); }}
          />
        ))}
      </ScrollView>

      {tasks.length ? (
        <>
          <Text style={s.label}>TASK (OPȚIONAL)</Text>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={s.row}>
            <Chip title="Fără task" active={!taskId} onPress={() => setTaskId("")} />
            {tasks.slice(0, 80).map((task) => (
              <Chip key={task.id} title={task.title} active={taskId === task.id} onPress={() => setTaskId(task.id)} />
            ))}
          </ScrollView>
        </>
      ) : null}

      <TextInput
        value={caption}
        onChangeText={setCaption}
        placeholder="Observație / ce se vede în fotografie..."
        placeholderTextColor="#94a3b8"
        style={s.input}
      />

      {photo ? (
        <>
          <Image source={{ uri: photo }} style={s.preview} />
          <View style={s.actions}>
            <Button title="Refă poza" kind="secondary" onPress={() => setPhoto(null)} />
            <Button title={busy ? "Se salvează..." : "Salvează"} disabled={busy} onPress={() => void save()} />
          </View>
        </>
      ) : (
        <>
          <CameraView ref={ref} style={s.camera} facing="back" />
          <Pressable onPress={() => void take()} style={s.shutter}><View style={s.shutterIn} /></Pressable>
        </>
      )}
    </ScrollView>
  );
}

const s = StyleSheet.create({
  page: { flex: 1, backgroundColor: colors.bg },
  content: { padding: 12, paddingBottom: 95, gap: 10 },
  label: { fontSize: 10, fontWeight: "900", letterSpacing: 1.4, color: colors.muted },
  row: { gap: 7, paddingRight: 14 },
  input: { height: 48, borderRadius: 14, borderWidth: 1, borderColor: colors.border, backgroundColor: "white", paddingHorizontal: 14, color: colors.text },
  camera: { height: 470, borderRadius: 22, overflow: "hidden" },
  preview: { height: 470, borderRadius: 22, backgroundColor: colors.ink },
  shutter: { alignSelf: "center", width: 74, height: 74, borderRadius: 40, borderWidth: 5, borderColor: "white", backgroundColor: colors.ink, alignItems: "center", justifyContent: "center", marginTop: -96, marginBottom: 24 },
  shutterIn: { width: 52, height: 52, borderRadius: 30, backgroundColor: colors.cyan },
  actions: { flexDirection: "row", gap: 8 },
  permission: { flex: 1, backgroundColor: colors.bg, alignItems: "center", justifyContent: "center", padding: 28, gap: 12 },
  pTitle: { fontSize: 22, fontWeight: "900", color: colors.text },
  pHelp: { fontSize: 14, color: colors.muted, textAlign: "center", lineHeight: 20 },
});
