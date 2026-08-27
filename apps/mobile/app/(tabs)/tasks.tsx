import * as Haptics from "expo-haptics";
import { useFocusEffect } from "expo-router";
import { useCallback, useMemo, useState } from "react";
import { Alert, FlatList, Pressable, StyleSheet, Text, TextInput, View } from "react-native";
import { Chip, Loading } from "@/components/ui";
import { useSession } from "@/context/session-provider";
import { colors } from "@/lib/theme";
import { isOnline, queueTask } from "@/lib/offline";
import { scheduleTaskReminder } from "@/lib/notifications";
import { supabase } from "@/lib/supabase";
import type { Task } from "@/lib/types";

type ViewMode = "mine" | "today" | "overdue" | "all";

function projectName(task: Task) {
  const project = task.projects;
  return Array.isArray(project) ? project[0]?.name ?? "Fără proiect" : project?.name ?? "Fără proiect";
}

export default function Tasks() {
  const { context } = useSession();
  const [rows, setRows] = useState<Task[]>([]);
  const [loading, setLoading] = useState(true);
  const [view, setView] = useState<ViewMode>("mine");
  const [query, setQuery] = useState("");
  const today = new Date().toISOString().slice(0, 10);

  const load = useCallback(async () => {
    if (!context) return;
    setLoading(true);
    const { data, error } = await supabase
      .from("tasks")
      .select("id,company_id,project_id,title,description,status,priority,progress,start_date,due_date,specialty,phase,work_package,assignee_user_id,projects(name)")
      .eq("company_id", context.companyId)
      .neq("status", "done")
      .neq("status", "not_applicable")
      .order("due_date", { ascending: true })
      .limit(2000);
    if (error) Alert.alert("Taskuri", error.message);
    setRows((data ?? []) as Task[]);
    setLoading(false);
  }, [context]);

  useFocusEffect(useCallback(() => { void load(); }, [load]));

  const filtered = useMemo(() => rows.filter((task) => {
    if (!context) return false;
    if (view === "mine" && task.assignee_user_id !== context.userId) return false;
    if (view === "today" && task.due_date !== today) return false;
    if (view === "overdue" && (!task.due_date || task.due_date >= today)) return false;
    const normalized = query.trim().toLowerCase();
    if (!normalized) return true;
    return [task.title, projectName(task), task.specialty, task.phase, task.work_package]
      .some((value) => String(value ?? "").toLowerCase().includes(normalized));
  }), [rows, view, query, context, today]);

  if (!context || loading) return <Loading label="Încarc taskurile..." />;
  const activeContext = context;

  async function update(task: Task, status: "in_progress" | "done") {
    const progress = status === "done" ? 100 : Math.max(5, Number(task.progress ?? 0));
    if (await isOnline()) {
      const { error } = await supabase.from("tasks").update({ status, progress, updated_at: new Date().toISOString() }).eq("id", task.id);
      if (error) {
        Alert.alert("Eroare", error.message);
        return;
      }
      await supabase.from("task_activity").insert({
        company_id: task.company_id,
        project_id: task.project_id,
        task_id: task.id,
        user_id: activeContext.userId,
        action: "status_change",
        from_status: task.status,
        to_status: status,
      });
    } else {
      await queueTask({
        taskId: task.id,
        companyId: task.company_id,
        projectId: task.project_id,
        userId: activeContext.userId,
        status,
        progress,
        fromStatus: task.status,
      });
    }
    await Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    setRows((current) => current.map((row) => row.id === task.id ? { ...row, status, progress } : row).filter((row) => row.status !== "done"));
  }

  return (
    <View style={s.page}>
      <View style={s.filters}>
        <TextInput value={query} onChangeText={setQuery} placeholder="Caută task, proiect, pachet..." placeholderTextColor="#94a3b8" style={s.search} />
        <View style={s.chips}>
          {([["mine", "Ale mele"], ["today", "Azi"], ["overdue", "Întârziate"], ["all", "Toate"]] as const)
            .map(([key, label]) => <Chip key={key} title={label} active={view === key} onPress={() => setView(key)} />)}
        </View>
        <Text style={s.count}>{filtered.length} taskuri</Text>
      </View>
      <FlatList
        data={filtered}
        keyExtractor={(item) => item.id}
        contentContainerStyle={s.list}
        renderItem={({ item: task }) => (
          <View style={s.card}>
            <View style={s.top}>
              <View style={{ flex: 1 }}>
                <View style={s.meta}><Text style={s.badge}>{task.specialty ?? "General"}</Text><Text style={s.badge}>{task.priority}</Text></View>
                <Text style={s.title}>{task.title}</Text>
                <Text style={s.project}>{projectName(task)}</Text>
              </View>
              <Text style={[s.date, task.due_date && task.due_date < today && { color: colors.red }]}>{task.due_date ?? "—"}</Text>
            </View>
            {task.phase || task.work_package ? <Text style={s.desc}>{[task.phase, task.work_package].filter(Boolean).join(" · ")}</Text> : null}
            <View style={s.buttons}>
              {task.status !== "in_progress" ? <Pressable style={s.secondary} onPress={() => void update(task, "in_progress")}><Text style={s.secondaryT}>Începe</Text></Pressable> : null}
              <Pressable style={s.primary} onPress={() => void update(task, "done")}><Text style={s.primaryT}>Finalizează</Text></Pressable>
              {task.due_date ? (
                <Pressable style={s.remind} onPress={() => void scheduleTaskReminder(task.title, task.due_date!).then((ok) => Alert.alert(ok ? "Reminder setat" : "Nu poate fi setat", ok ? "Vei primi notificare la 08:00 în ziua termenului." : "Termenul a trecut deja."))}>
                  <Text style={s.remindT}>🔔</Text>
                </Pressable>
              ) : null}
            </View>
          </View>
        )}
        ListEmptyComponent={<Text style={s.empty}>Nu sunt taskuri în filtrul acesta.</Text>}
      />
    </View>
  );
}

const s = StyleSheet.create({
  page: { flex: 1, backgroundColor: colors.bg },
  filters: { padding: 12, borderBottomWidth: 1, borderColor: colors.border, backgroundColor: "#f8fafc", gap: 9 },
  search: { height: 46, borderRadius: 14, borderWidth: 1, borderColor: colors.border, backgroundColor: "white", paddingHorizontal: 14, color: colors.text },
  chips: { flexDirection: "row", gap: 7 },
  count: { fontSize: 11, fontWeight: "800", color: colors.muted },
  list: { padding: 12, paddingBottom: 95, gap: 10 },
  card: { backgroundColor: "white", borderWidth: 1, borderColor: colors.border, borderRadius: 20, padding: 14, gap: 10 },
  top: { flexDirection: "row", gap: 10 },
  meta: { flexDirection: "row", gap: 6, marginBottom: 6 },
  badge: { fontSize: 9, fontWeight: "900", color: colors.cyanDark, backgroundColor: "#ecfeff", borderRadius: 999, paddingHorizontal: 7, paddingVertical: 4, overflow: "hidden" },
  title: { fontSize: 15, fontWeight: "900", color: colors.text, lineHeight: 20 },
  project: { fontSize: 11, fontWeight: "700", color: colors.muted, marginTop: 4 },
  date: { fontSize: 11, fontWeight: "900", color: colors.muted },
  desc: { fontSize: 11, color: colors.muted },
  buttons: { flexDirection: "row", gap: 7 },
  primary: { flex: 1, height: 42, borderRadius: 12, backgroundColor: colors.cyan, alignItems: "center", justifyContent: "center" },
  primaryT: { fontWeight: "900", color: colors.ink, fontSize: 12 },
  secondary: { flex: 1, height: 42, borderRadius: 12, borderWidth: 1, borderColor: colors.border, alignItems: "center", justifyContent: "center" },
  secondaryT: { fontWeight: "900", color: colors.text, fontSize: 12 },
  remind: { width: 42, height: 42, borderRadius: 12, backgroundColor: "#f1f5f9", alignItems: "center", justifyContent: "center" },
  remindT: { fontSize: 16 },
  empty: { textAlign: "center", marginTop: 50, color: colors.muted, fontWeight: "700" },
});
