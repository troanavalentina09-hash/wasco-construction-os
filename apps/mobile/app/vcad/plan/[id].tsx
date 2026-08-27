import { Stack, useLocalSearchParams } from "expo-router";
import { useEffect, useMemo, useRef, useState } from "react";
import { Alert, Pressable, SafeAreaView, StyleSheet, Text, View } from "react-native";
import { WebView } from "react-native-webview";
import { Loading } from "@/components/ui";
import { colors } from "@/lib/theme";
import type { CadReviewItem } from "@/lib/types";
import { apiJson } from "@/lib/wasco-api";

type Detail={previewUrl:string|null;review:CadReviewItem[];job:any};
const esc=(v:string)=>v.replace(/\\/g,"\\\\").replace(/`/g,"\\`").replace(/\$\{/g,"\\${");
export default function Plan(){
 const {id,reviewId}=useLocalSearchParams<{id:string;reviewId?:string}>(); const [data,setData]=useState<Detail|null>(null); const [selected,setSelected]=useState(reviewId||""); const web=useRef<WebView>(null);
 useEffect(()=>{if(!id)return;apiJson<Detail>(`/api/vcad/jobs/${id}`).then(d=>{setData(d);if(!selected)setSelected(d.review?.[0]?.id||"");}).catch(e=>Alert.alert("V-CAD",e instanceof Error?e.message:"Eroare"));},[id]);
 const items=data?.review??[]; const index=Math.max(0,items.findIndex(x=>x.id===selected)); const item=items[index];
 useEffect(()=>{if(item) web.current?.postMessage(JSON.stringify({type:"focus",x:Number(item.x||0),y:Number(item.y||0),label:`${item.code||""} ${item.label||""}`}));},[item?.id]);
 const html=useMemo(()=>{if(!data?.previewUrl)return ""; const url=esc(data.previewUrl); return `<!doctype html><html><head><meta name="viewport" content="width=device-width,initial-scale=1,maximum-scale=1,user-scalable=no"><style>html,body,#root{margin:0;width:100%;height:100%;overflow:hidden;background:#fff}svg{width:100%;height:100%;display:block;touch-action:none}.marker{fill:#facc15;fill-opacity:.25;stroke:#e11d48;stroke-width:4;vector-effect:non-scaling-stroke}.marker2{fill:#e11d48}.lbl{font:700 14px Arial;fill:#111;paint-order:stroke;stroke:white;stroke-width:4;vector-effect:non-scaling-stroke}</style></head><body><div id="root"></div><script>
let svg,base,current,start=null,pinch=null;const root=document.getElementById('root');
function setVB(v){current=v;svg.setAttribute('viewBox',v.join(' '));}
function focus(x,y,label){if(!svg)return;const yy=-Number(y||0),xx=Number(x||0);const b=base||current;const span=Math.max(b[2],b[3]);const s=Math.max(500,span*.045);setVB([xx-s,yy-s,s*2,s*2]);svg.querySelectorAll('.wasco-focus').forEach(n=>n.remove());const ns='http://www.w3.org/2000/svg';const c=document.createElementNS(ns,'circle');c.setAttribute('class','wasco-focus marker');c.setAttribute('cx',xx);c.setAttribute('cy',yy);c.setAttribute('r',String(Math.max(60,s*.09)));svg.appendChild(c);const d=document.createElementNS(ns,'circle');d.setAttribute('class','wasco-focus marker2');d.setAttribute('cx',xx);d.setAttribute('cy',yy);d.setAttribute('r',String(Math.max(14,s*.018)));svg.appendChild(d);}
fetch(\`${url}\`).then(r=>r.text()).then(t=>{root.innerHTML=t;svg=root.querySelector('svg');base=(svg.getAttribute('viewBox')||'0 0 1000 1000').trim().split(/\\s+/).map(Number);current=[...base];svg.setAttribute('preserveAspectRatio','xMidYMid meet');});
function pt(t){return {x:t.clientX,y:t.clientY}}
root.addEventListener('touchstart',e=>{if(!svg)return;if(e.touches.length===1){start={...pt(e.touches[0]),vb:[...current]};pinch=null}else if(e.touches.length===2){const a=pt(e.touches[0]),b=pt(e.touches[1]);pinch={dist:Math.hypot(a.x-b.x,a.y-b.y),vb:[...current],cx:(a.x+b.x)/2,cy:(a.y+b.y)/2};start=null}}, {passive:false});
root.addEventListener('touchmove',e=>{if(!svg)return;e.preventDefault();const rect=root.getBoundingClientRect();if(e.touches.length===1&&start){const p=pt(e.touches[0]),dx=(p.x-start.x)/rect.width*start.vb[2],dy=(p.y-start.y)/rect.height*start.vb[3];setVB([start.vb[0]-dx,start.vb[1]-dy,start.vb[2],start.vb[3]])}else if(e.touches.length===2&&pinch){const a=pt(e.touches[0]),b=pt(e.touches[1]),dist=Math.hypot(a.x-b.x,a.y-b.y),scale=Math.max(.12,Math.min(8,pinch.dist/Math.max(1,dist))),nw=pinch.vb[2]*scale,nh=pinch.vb[3]*scale,cx=pinch.vb[0]+pinch.vb[2]/2,cy=pinch.vb[1]+pinch.vb[3]/2;setVB([cx-nw/2,cy-nh/2,nw,nh])}}, {passive:false});
root.addEventListener('touchend',()=>{start=null;pinch=null});
window.addEventListener('message',e=>{try{const m=JSON.parse(e.data);if(m.type==='focus')focus(m.x,m.y,m.label)}catch{}});document.addEventListener('message',e=>{try{const m=JSON.parse(e.data);if(m.type==='focus')focus(m.x,m.y,m.label)}catch{}});
</script></body></html>`;},[data?.previewUrl]);
 if(!data||!html)return <View style={s.loading}><Loading/></View>;
 return <SafeAreaView style={s.screen}><Stack.Screen options={{title:"Verificare pe plan",headerShown:true}}/><View style={s.toolbar}><Pressable disabled={index<=0} onPress={()=>setSelected(items[index-1]?.id||selected)} style={s.btn}><Text style={s.btnT}>‹ Anterior</Text></Pressable><View style={s.info}><Text numberOfLines={1} style={s.code}>{item?.code||"Element"}</Text><Text style={s.count}>{index+1}/{items.length}</Text></View><Pressable disabled={index>=items.length-1} onPress={()=>setSelected(items[index+1]?.id||selected)} style={s.btn}><Text style={s.btnT}>Următor ›</Text></Pressable></View><WebView ref={web} originWhitelist={["*"]} source={{html}} javaScriptEnabled allowFileAccess={false} mixedContentMode="never" style={{flex:1}} /></SafeAreaView>;
}
const s=StyleSheet.create({screen:{flex:1,backgroundColor:"white"},loading:{flex:1,justifyContent:"center",backgroundColor:colors.bg},toolbar:{height:62,flexDirection:"row",alignItems:"center",gap:8,paddingHorizontal:8,borderBottomWidth:1,borderColor:colors.border,backgroundColor:"white"},btn:{minWidth:88,paddingHorizontal:8,height:42,borderRadius:10,borderWidth:1,borderColor:colors.border,alignItems:"center",justifyContent:"center"},btnT:{fontWeight:"900",fontSize:12,color:colors.cyanDark},info:{flex:1,alignItems:"center"},code:{fontSize:12,fontWeight:"900",color:colors.text,maxWidth:"100%"},count:{fontSize:10,color:colors.muted,marginTop:2}});
