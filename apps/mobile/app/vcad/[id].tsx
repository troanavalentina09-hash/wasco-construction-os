import { Link, Stack, useLocalSearchParams } from "expo-router";
import { useEffect, useMemo, useState } from "react";
import { Alert, Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { Button, Card, H1, Loading, Muted } from "@/components/ui";
import { colors } from "@/lib/theme";
import type { CadReviewItem } from "@/lib/types";
import { apiJson } from "@/lib/wasco-api";

type Detail={job:any;result:any;previewUrl:string|null;bom:any[];review:CadReviewItem[];unresolved:any[];learningStats:any};
export default function VcadDetail(){
  const { id }=useLocalSearchParams<{id:string}>(); const [data,setData]=useState<Detail|null>(null); const [busy,setBusy]=useState(false);
  async function load(){ if(!id)return; try{setData(await apiJson<Detail>(`/api/vcad/jobs/${id}`));}catch(e){Alert.alert("V-CAD",e instanceof Error?e.message:"Eroare");} }
  useEffect(()=>{void load();},[id]);
  const pending=useMemo(()=>data?.review?.filter(x=>!x.decision||x.decision==="pending")??[],[data]);
  async function review(item:CadReviewItem,decision:"approved"|"rejected"){
    setBusy(true); try{await apiJson(`/api/vcad/review/${item.id}`,{method:"PATCH",body:JSON.stringify({decision,origin:"mobile-human-review"})}); await load();}catch(e){Alert.alert("V-CAD",e instanceof Error?e.message:"Eroare");}finally{setBusy(false);}
  }
  if(!data)return <View style={s.center}><Loading /></View>;
  return <><Stack.Screen options={{title:data.job?.cad_drawings?.file_name||"V-CAD"}}/><ScrollView style={s.screen} contentContainerStyle={s.content}>
    <H1>{data.job?.cad_drawings?.file_name||"Plan CAD"}</H1><Muted>{data.job.status} · {data.result?"rezultat disponibil":"în procesare"}</Muted>
    <View style={s.stats}><Stat n={data.result?.bom_count??0} t="BOM"/><Stat n={data.result?.review_count??0} t="Verificări"/><Stat n={data.learningStats?.trustedPatterns??0} t="Tipare AI"/></View>
    {data.previewUrl&&data.result?<Link href={{pathname:"/vcad/plan/[id]",params:{id,reviewId:pending[0]?.id??""}}} asChild><Pressable style={s.plan}><Text style={s.planT}>Deschide planul interactiv</Text></Pressable></Link>:null}
    <Text style={s.section}>De verificat ({pending.length})</Text>
    {pending.slice(0,150).map((item)=><Card key={item.id}><Text style={s.code}>{item.code||"—"} · {item.label||"Element"}</Text><Muted>{item.discipline||"—"} · confidence {Math.round(Number(item.confidence||0)*100)}%</Muted>{item.learning_prediction?<Text style={s.ai}>AI: {item.learning_prediction.code} · {Math.round(Number(item.learning_prediction.confidence||0)*100)}% · {item.learning_prediction.support||0} confirmări</Text>:null}<View style={s.actions}><Link href={{pathname:"/vcad/plan/[id]",params:{id,reviewId:item.id}}} asChild><Pressable style={s.secondary}><Text style={s.secondaryT}>Vezi pe plan</Text></Pressable></Link><Button title="Acceptă" disabled={busy} onPress={()=>void review(item,"approved")}/><Button title="Respinge" kind="secondary" disabled={busy} onPress={()=>void review(item,"rejected")}/></View></Card>)}
  </ScrollView></>;
}
function Stat({n,t}:{n:number;t:string}){return <View style={s.stat}><Text style={s.n}>{n}</Text><Text style={s.t}>{t}</Text></View>}
const s=StyleSheet.create({screen:{flex:1,backgroundColor:colors.bg},content:{padding:16,paddingBottom:80,gap:12},center:{flex:1,justifyContent:"center",backgroundColor:colors.bg},stats:{flexDirection:"row",gap:8},stat:{flex:1,padding:12,borderRadius:16,backgroundColor:"white",borderWidth:1,borderColor:colors.border},n:{fontSize:21,fontWeight:"900",color:colors.text},t:{fontSize:10,fontWeight:"800",color:colors.muted},plan:{backgroundColor:colors.ink,padding:16,borderRadius:16,alignItems:"center"},planT:{color:"white",fontWeight:"900"},section:{fontSize:17,fontWeight:"900",color:colors.text,marginTop:4},code:{fontSize:14,fontWeight:"900",color:colors.text},ai:{marginTop:8,fontSize:11,fontWeight:"800",color:colors.cyanDark},actions:{flexDirection:"row",flexWrap:"wrap",gap:8,marginTop:10},secondary:{borderWidth:1,borderColor:colors.border,borderRadius:12,paddingHorizontal:14,justifyContent:"center",minHeight:44},secondaryT:{fontWeight:"900",color:colors.cyanDark}});
