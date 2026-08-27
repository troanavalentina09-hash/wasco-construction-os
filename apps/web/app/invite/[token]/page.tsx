import Link from "next/link";
import { Building2, Mail, ShieldCheck } from "lucide-react";
import AcceptInvitationButton from "@/components/invitations/accept-invitation-button";
import { formatRole } from "@/lib/format";
import { createClient } from "@/lib/supabase/server";

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export default async function InvitationPage({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const supabase = await createClient();
  const { data: authData } = await supabase.auth.getUser();
  const user = authData.user;
  const nextPath = `/invite/${encodeURIComponent(token)}`;

  if (!user) {
    return <main className="flex min-h-screen items-center justify-center bg-slate-100 p-6"><section className="w-full max-w-md rounded-2xl bg-white p-7 shadow-sm"><p className="text-sm font-black text-cyan-700">WASCO</p><h1 className="mt-2 text-2xl font-black">Ai primit o invitație</h1><p className="mt-2 text-sm leading-6 text-slate-500">Autentifică-te cu adresa de email pe care ai primit invitația, apoi o vei putea accepta.</p><div className="mt-6 grid gap-2"><Link href={`/login?next=${encodeURIComponent(nextPath)}`} className="flex h-11 items-center justify-center rounded-xl bg-slate-950 text-sm font-bold text-white">Autentificare</Link><Link href={`/register?next=${encodeURIComponent(nextPath)}`} className="flex h-11 items-center justify-center rounded-xl border border-slate-200 text-sm font-bold">Creează cont</Link></div></section></main>;
  }

  if (!UUID_RE.test(token)) return <InvitationError text="Linkul de invitație nu este valid."/>;
  const { data: invitationData, error } = await supabase.rpc("get_company_invitation", { p_token: token }).maybeSingle();
  const data = invitationData as { invitation_expires_at: string; invitation_accepted_at: string | null; invitation_company_name: string; invitation_email: string; invitation_role: string } | null;
  if (error || !data) return <InvitationError text="Invitația nu există, a expirat sau aparține altei adrese de email."/>;

  const accepted = Boolean(data.invitation_accepted_at);

  return <main className="flex min-h-screen items-center justify-center bg-slate-100 p-6"><section className="w-full max-w-md rounded-2xl bg-white p-7 shadow-sm"><p className="text-sm font-black text-cyan-700">WASCO</p><h1 className="mt-2 text-2xl font-black">Invitație în companie</h1><div className="mt-6 space-y-3 rounded-xl bg-slate-50 p-4 text-sm"><p className="flex items-center gap-2"><Building2 size={17} className="text-cyan-700"/><strong>{data.invitation_company_name}</strong></p><p className="flex items-center gap-2 text-slate-600"><Mail size={17}/>{data.invitation_email}</p><p className="flex items-center gap-2 text-slate-600"><ShieldCheck size={17}/>Rol: {formatRole(data.invitation_role)}</p></div>{accepted ? <p className="mt-5 rounded-xl bg-emerald-50 p-3 text-sm font-bold text-emerald-700">Invitația a fost deja acceptată.</p> : <div className="mt-5"><AcceptInvitationButton token={token}/></div>}<Link href="/dashboard" className="mt-4 block text-center text-sm font-bold text-slate-500">Înapoi în aplicație</Link></section></main>;
}

function InvitationError({ text }: { text: string }) {
  return <main className="flex min-h-screen items-center justify-center bg-slate-100 p-6"><section className="w-full max-w-md rounded-2xl bg-white p-7 text-center shadow-sm"><p className="text-sm font-black text-cyan-700">WASCO</p><h1 className="mt-2 text-xl font-black">Invitație indisponibilă</h1><p className="mt-3 text-sm leading-6 text-slate-500">{text}</p><Link href="/dashboard" className="mt-5 inline-flex h-11 items-center rounded-xl bg-slate-950 px-4 text-sm font-bold text-white">Mergi la aplicație</Link></section></main>;
}
