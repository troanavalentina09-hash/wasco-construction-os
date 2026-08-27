import { Redirect } from "expo-router";
import { useState } from "react";
import { Alert, KeyboardAvoidingView, Platform, StyleSheet, Text, View } from "react-native";
import { Button, Field } from "@/components/ui";
import { useSession } from "@/context/session-provider";
import { colors } from "@/lib/theme";
import { supabase } from "@/lib/supabase";

export default function Login(){
 const { session, loading }=useSession(); const [email,setEmail]=useState(""); const [password,setPassword]=useState(""); const [busy,setBusy]=useState(false);
 if(!loading && session) return <Redirect href="/(tabs)"/>;
 async function submit(){ if(!email.trim()||!password){Alert.alert("Completează emailul și parola");return;} setBusy(true); const {error}=await supabase.auth.signInWithPassword({email:email.trim(),password}); setBusy(false); if(error) Alert.alert("Autentificare nereușită",error.message); }
 return <KeyboardAvoidingView behavior={Platform.OS==="ios"?"padding":undefined} style={s.page}><View style={s.brand}><Text style={s.logo}>W</Text><Text style={s.name}>WASCO</Text><Text style={s.sub}>Field Operations</Text></View><View style={s.form}><Text style={s.title}>Intră în aplicație</Text><Text style={s.help}>Folosește același cont ca în WASCO de pe calculator.</Text><Field label="Email" autoCapitalize="none" keyboardType="email-address" value={email} onChangeText={setEmail}/><Field label="Parolă" secureTextEntry value={password} onChangeText={setPassword}/><Button title={busy?"Se conectează...":"Autentificare"} disabled={busy} onPress={()=>void submit()}/></View></KeyboardAvoidingView>
}
const s=StyleSheet.create({page:{flex:1,backgroundColor:colors.ink,justifyContent:"center",padding:24,gap:28},brand:{alignItems:"center"},logo:{width:66,height:66,borderRadius:20,textAlign:"center",textAlignVertical:"center",backgroundColor:colors.cyan,color:colors.ink,fontSize:36,fontWeight:"900",overflow:"hidden"},name:{marginTop:14,fontSize:29,fontWeight:"900",letterSpacing:4,color:"white"},sub:{color:"#94a3b8",fontSize:13,marginTop:3},form:{backgroundColor:"white",borderRadius:26,padding:20,gap:14},title:{fontSize:23,fontWeight:"900",color:colors.text},help:{fontSize:13,lineHeight:19,color:colors.muted}})
