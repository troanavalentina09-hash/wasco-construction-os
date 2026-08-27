import { Link, Stack, useFocusEffect } from "expo-router";
import { useCallback, useState } from "react";
import { Alert, Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { Card, H1, Loading, Muted, Screen } from "@/components/ui";
import { useSession } from "@/context/session-provider";
import { supabase } from "@/lib/supabase";
import { colors } from "@/lib/theme";
import type { CadJob, Project } from "@/lib/types";
import { apiJson } from "@/lib/wasco-api";

export default function VcadHome() {
  const { context } = useSession();
  const [projects, setProjects] = useState<Project[]>([]);
  const [projectId, setProjectId] = useState("");
  const [jobs, setJobs] = useState<CadJob[]>([]);
  const [workerOnline, setWorkerOnline] = useState<boolean | null>(null);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    if (!context) return;
    setLoading(true);
    try {
      void apiJson<{ online: boolean }>("/api/vcad/health").then((health) => setWorkerOnline(health.online)).catch(() => setWorkerOnline(null));
      const { data, error } = await supabase.from("projects").select("id,code,name,status,progress,deadline,address,city").eq("company_id", context.companyId).order("updated_at", { ascending: false }).limit(50);
      if (error) throw error;
      const rows = (data ?? []) as Project[];
      setProjects(rows);
      const active = projectId || rows[0]?.id || "";
      if (active && active !== projectId) setProjectId(active);
      if (active) {
        const result = await apiJson<{ jobs: CadJob[] }>(`/api/vcad/jobs?projectId=${encodeURIComponent(active)}`);
        setJobs(result.jobs ?? []);
      } else setJobs([]);
    } catch (error) { Alert.alert("V-CAD", error instanceof Error ? error.message : "Nu am putut încărca analizele."); }
    finally { setLoading(false); }
  }, [context, projectId]);
  useFocusEffect(useCallback(() => { void load(); }, [load]));

  if (!context) return <Screen><H1>V-CAD</H1><Muted>Cont fără companie activă.</Muted></Screen>;
  return <>
    <Stack.Screen options={{ title: "V-CAD · Planuri" }} />
    <ScrollView style={s.screen} contentContainerStyle={s.content}>
      <H1>V-CAD</H1><Muted>Analiză DWG/DXF în cloud · aceeași memorie AI ca în WASCO Web.</Muted>
      <View style={s.cloudStatus}><View style={[s.dot, workerOnline === true ? s.dotOnline : workerOnline === false ? s.dotOffline : s.dotUnknown]} /><Text style={s.cloudStatusText}>{workerOnline === true ? "Motor V-CAD Cloud online" : workerOnline === false ? "Motor V-CAD Cloud offline" : "Status worker necunoscut"}</Text></View>
      <Link href="/vcad/upload" asChild>
        <Pressable style={s.uploadButton}><Text style={s.uploadButtonText}>+ Încarcă DWG / DXF de pe telefon</Text></Pressable>
      </Link>
      <Text style={s.section}>Proiect</Text>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={s.projects}>
        {projects.map((p) => <Pressable key={p.id} style={[s.projectPill, projectId===p.id && s.projectActive]} onPress={() => setProjectId(p.id)}><Text style={[s.projectText, projectId===p.id && s.projectTextActive]}>{p.code} · {p.name}</Text></Pressable>)}
      </ScrollView>
      {loading ? <Loading /> : jobs.length === 0 ? <Card><Muted>Nu există încă analize V-CAD pentru proiectul selectat.</Muted></Card> : jobs.map((job) => (
        <Link key={job.id} href={{ pathname:"/vcad/[id]", params:{ id:job.id } }} asChild>
          <Pressable><Card><View style={s.row}><View style={{flex:1}}><Text style={s.job}>{job.cad_drawings?.file_name || "Plan CAD"}</Text><Muted>{job.status} · V-CAD {job.vcad_version || "—"}</Muted></View><Text style={s.arrow}>›</Text></View>{job.error_message ? <Text style={s.error}>{job.error_message}</Text>:null}</Card></Pressable>
        </Link>
      ))}
    </ScrollView>
  </>;
}
const s=StyleSheet.create({screen:{flex:1,backgroundColor:colors.bg},content:{padding:16,paddingBottom:80,gap:12},cloudStatus:{flexDirection:"row",alignItems:"center",gap:8,alignSelf:"flex-start",paddingHorizontal:10,paddingVertical:6,borderRadius:999,backgroundColor:"white",borderWidth:1,borderColor:colors.border},cloudStatusText:{fontSize:11,fontWeight:"900",color:colors.text},dot:{width:8,height:8,borderRadius:999},dotOnline:{backgroundColor:colors.green},dotOffline:{backgroundColor:colors.red},dotUnknown:{backgroundColor:colors.muted},uploadButton:{minHeight:48,borderRadius:14,backgroundColor:colors.cyan,alignItems:"center",justifyContent:"center",paddingHorizontal:16},uploadButtonText:{fontWeight:"900",fontSize:14,color:colors.ink},section:{fontWeight:"900",fontSize:15,color:colors.text},projects:{gap:8,paddingVertical:4},projectPill:{paddingHorizontal:12,paddingVertical:9,borderRadius:999,backgroundColor:"white",borderWidth:1,borderColor:colors.border},projectActive:{backgroundColor:colors.ink,borderColor:colors.ink},projectText:{fontWeight:"800",fontSize:12,color:colors.text},projectTextActive:{color:"white"},row:{flexDirection:"row",alignItems:"center",gap:10},job:{fontWeight:"900",fontSize:15,color:colors.text},arrow:{fontSize:30,color:colors.cyanDark},error:{marginTop:8,color:colors.red,fontSize:12}});
