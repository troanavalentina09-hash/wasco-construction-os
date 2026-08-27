import type { PropsWithChildren } from "react";
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, TextInput, View, type TextInputProps } from "react-native";
import { colors } from "@/lib/theme";

export function Screen({ children, scroll = true }: PropsWithChildren<{ scroll?: boolean }>) {
  if (!scroll) return <View style={s.screen}>{children}</View>;
  return <ScrollView style={s.screen} contentContainerStyle={s.content} keyboardShouldPersistTaps="handled">{children}</ScrollView>;
}
export function Card({ children, dark = false }: PropsWithChildren<{ dark?: boolean }>) { return <View style={[s.card, dark && s.cardDark]}>{children}</View>; }
export function H1({ children }: PropsWithChildren) { return <Text style={s.h1}>{children}</Text>; }
export function H2({ children }: PropsWithChildren) { return <Text style={s.h2}>{children}</Text>; }
export function Muted({ children }: PropsWithChildren) { return <Text style={s.muted}>{children}</Text>; }
export function Field(props: TextInputProps & { label?: string }) { return <View style={{ gap: 6 }}>{props.label ? <Text style={s.label}>{props.label}</Text> : null}<TextInput placeholderTextColor="#94a3b8" {...props} style={[s.input, props.multiline && { minHeight: 96, textAlignVertical: "top" }, props.style]} /></View>; }
export function Button({ title, onPress, kind = "primary", disabled = false }: { title: string; onPress: () => void; kind?: "primary"|"secondary"|"danger"; disabled?: boolean }) { return <Pressable disabled={disabled} onPress={onPress} style={({ pressed }) => [s.button, kind === "secondary" && s.buttonSecondary, kind === "danger" && s.buttonDanger, (pressed || disabled) && { opacity: .65 }]}><Text style={[s.buttonText, kind === "secondary" && { color: colors.text }]}>{title}</Text></Pressable>; }
export function Chip({ title, active, onPress }: { title: string; active?: boolean; onPress?: () => void }) { return <Pressable onPress={onPress} style={[s.chip, active && s.chipActive]}><Text style={[s.chipText, active && s.chipTextActive]} numberOfLines={1}>{title}</Text></Pressable>; }
export function Loading({ label = "Se încarcă..." }: { label?: string }) { return <View style={s.loading}><ActivityIndicator color={colors.cyanDark}/><Text style={s.muted}>{label}</Text></View>; }

const s = StyleSheet.create({
  screen:{ flex:1, backgroundColor:colors.bg }, content:{ padding:16, paddingBottom:110, gap:14 },
  card:{ backgroundColor:colors.card, borderRadius:22, borderWidth:1, borderColor:colors.border, padding:16 }, cardDark:{ backgroundColor:colors.ink, borderColor:colors.ink },
  h1:{ fontSize:28, lineHeight:34, fontWeight:"900", color:colors.text }, h2:{ fontSize:18, lineHeight:24, fontWeight:"900", color:colors.text },
  muted:{ color:colors.muted, fontSize:13, lineHeight:19 }, label:{ fontWeight:"800", fontSize:12, color:colors.text },
  input:{ minHeight:48, borderWidth:1, borderColor:colors.border, backgroundColor:"#fff", borderRadius:14, paddingHorizontal:14, paddingVertical:11, color:colors.text, fontSize:15 },
  button:{ minHeight:48, borderRadius:14, paddingHorizontal:16, alignItems:"center", justifyContent:"center", backgroundColor:colors.cyan },
  buttonSecondary:{ backgroundColor:"#fff", borderWidth:1, borderColor:colors.border }, buttonDanger:{ backgroundColor:"#fecaca" },
  buttonText:{ color:colors.ink, fontWeight:"900", fontSize:14 }, chip:{ height:38, maxWidth:220, paddingHorizontal:13, borderRadius:999, backgroundColor:"#fff", borderWidth:1, borderColor:colors.border, justifyContent:"center" },
  chipActive:{ backgroundColor:colors.ink, borderColor:colors.ink }, chipText:{ color:colors.muted, fontSize:12, fontWeight:"800" }, chipTextActive:{ color:"#fff" },
  loading:{ flex:1, alignItems:"center", justifyContent:"center", gap:10, backgroundColor:colors.bg }
});
