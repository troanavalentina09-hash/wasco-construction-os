import { Redirect } from "expo-router";
import { Loading } from "@/components/ui";
import { useSession } from "@/context/session-provider";
export default function Index(){ const { session, loading } = useSession(); if(loading) return <Loading/>; return <Redirect href={session ? "/(tabs)" : "/login"}/>; }
