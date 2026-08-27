import { Building2, KeyRound, PlugZap, ShieldCheck, UserRound, Users } from "lucide-react";
import CompanyForm from "@/components/setari/companie-form";
import BillingIntegrationForm from "@/components/billing/billing-integration-form";
import MemberManagement from "@/components/setari/member-management";
import PasswordForm from "@/components/setari/password-form";
import ProfileForm from "@/components/setari/profil-form";
import MfaManager from "@/components/security/mfa-manager";
import SsoSettings from "@/components/setari/sso-settings";
import PrivacyControls from "@/components/privacy/privacy-controls";
import SupportAccessManager from "@/components/support/support-access-manager";
import PageHeader from "@/components/shared/page-header";
import { getAppContext } from "@/lib/app-context";
import { formatRole } from "@/lib/format";
import { getSafeIntegration } from "@/lib/billing/integration-store";
import { createClient } from "@/lib/supabase/server";

export default async function SettingsPage() {
  const context = await getAppContext();
  const supabase = await createClient();
  const [profileRes, companyRes, membersRes, billingIntegration, ssoRes] = await Promise.all([
    supabase.from("profiles").select("first_name,last_name,phone,job_title").eq("id", context.userId).maybeSingle(),
    supabase.from("companies").select("*").eq("id", context.companyId).maybeSingle(),
    supabase.from("company_members").select("id,role,license_type,is_active,user_id").eq("company_id", context.companyId).order("created_at"),
    getSafeIntegration(supabase, context.companyId),
    supabase.from("company_sso_settings").select("enabled,domain,provider_label,enforced").eq("company_id", context.companyId).maybeSingle(),
  ]);

  const profile = profileRes.data;
  const company = companyRes.data;
  const rawMembers = membersRes.data ?? [];
  const userIds = rawMembers.map((member) => member.user_id);
  const profilesRes = userIds.length
    ? await supabase.from("profiles").select("id,first_name,last_name,email").in("id", userIds)
    : { data: [] as { id: string; first_name: string | null; last_name: string | null; email: string | null }[] };
  const profileMap = new Map((profilesRes.data ?? []).map((entry) => [entry.id, entry]));
  const members = rawMembers.map((member) => {
    const memberProfile = profileMap.get(member.user_id);
    return {
      id: member.id,
      userId: member.user_id,
      role: member.role,
      licenseType: member.license_type ?? "office",
      isActive: member.is_active,
      name: [memberProfile?.first_name, memberProfile?.last_name].filter(Boolean).join(" "),
      email: memberProfile?.email ?? "",
    };
  });
  const canManage = ["owner", "admin"].includes(context.role);
  const invitationsRes = canManage
    ? await supabase.from("company_invitations").select("id,email,role,license_type,token,expires_at").eq("company_id", context.companyId).is("accepted_at", null).gt("expires_at", new Date().toISOString()).order("created_at", { ascending: false })
    : { data: [] as { id: string; email: string; role: string; license_type: string; token: string; expires_at: string }[] };
  const supportRes = canManage ? await supabase.from("support_access_grants").select("expires_at").eq("company_id", context.companyId).is("revoked_at", null).gt("expires_at", new Date().toISOString()).order("expires_at", { ascending: false }).limit(1).maybeSingle() : { data: null as { expires_at: string } | null };
  const invitations = (invitationsRes.data ?? []).map((invite) => ({
    id: invite.id,
    email: invite.email,
    role: invite.role,
    licenseType: invite.license_type ?? "office",
    token: invite.token,
    expiresAt: invite.expires_at,
  }));

  return (
    <main className="mx-auto max-w-6xl p-4 sm:p-6 lg:p-8">
      <PageHeader eyebrow="Administrare" title="Setări" description="Profilul, compania, accesul colegilor, securitatea și integrările WASCO." />
      <section className="grid gap-6 lg:grid-cols-2">
        <article className="rounded-2xl border border-slate-200 bg-white shadow-sm">
          <div className="flex items-center gap-3 border-b border-slate-200 p-5"><span className="flex h-10 w-10 items-center justify-center rounded-xl bg-cyan-50 text-cyan-700"><UserRound size={20}/></span><div><h2 className="font-black">Profil utilizator</h2><p className="text-xs text-slate-500">{context.email}</p></div></div>
          <div className="p-5"><ProfileForm userId={context.userId} firstName={profile?.first_name ?? ""} lastName={profile?.last_name ?? ""} phone={profile?.phone ?? ""} jobTitle={profile?.job_title ?? ""}/></div>
        </article>

        <article className="rounded-2xl border border-slate-200 bg-white shadow-sm">
          <div className="flex items-center gap-3 border-b border-slate-200 p-5"><span className="flex h-10 w-10 items-center justify-center rounded-xl bg-cyan-50 text-cyan-700"><Building2 size={20}/></span><div><h2 className="font-black">Companie</h2><p className="text-xs text-slate-500">Rol: {formatRole(context.role)}</p></div></div>
          <div className="p-5"><CompanyForm companyId={context.companyId} name={company?.name ?? context.companyName} legalName={company?.legal_name ?? ""} cui={company?.cui ?? ""} registrationNumber={company?.registration_number ?? ""} email={company?.email ?? ""} phone={company?.phone ?? ""} address={company?.address ?? ""} city={company?.city ?? ""} county={company?.county ?? ""}/></div>
        </article>

        <article className="rounded-2xl border border-slate-200 bg-white shadow-sm">
          <div className="flex items-center gap-3 border-b border-slate-200 p-5"><span className="flex h-10 w-10 items-center justify-center rounded-xl bg-cyan-50 text-cyan-700"><KeyRound size={20}/></span><div><h2 className="font-black">Securitate</h2><p className="text-xs text-slate-500">Actualizare parolă</p></div></div>
          <div className="space-y-6 p-5"><PasswordForm/><div className="border-t border-slate-100 pt-5"><MfaManager/></div></div>
        </article>

        <article className="rounded-2xl border border-slate-200 bg-white shadow-sm">
          <div className="flex items-center gap-3 border-b border-slate-200 p-5"><span className="flex h-10 w-10 items-center justify-center rounded-xl bg-cyan-50 text-cyan-700"><Users size={20}/></span><div><h2 className="font-black">Acces companie</h2><p className="text-xs text-slate-500">Membri, roluri și invitații</p></div></div>
          <div className="p-5"><MemberManagement companyId={context.companyId} currentUserId={context.userId} canManage={canManage} members={members} invitations={invitations}/></div>
        </article>


        <article className="rounded-2xl border border-slate-200 bg-white shadow-sm lg:col-span-2">
          <div className="flex items-center gap-3 border-b border-slate-200 p-5"><span className="flex h-10 w-10 items-center justify-center rounded-xl bg-cyan-50 text-cyan-700"><ShieldCheck size={20}/></span><div><h2 className="font-black">Enterprise SSO / SAML</h2><p className="text-xs text-slate-500">Domeniu organizație și politică de autentificare</p></div></div>
          <div className="p-5"><SsoSettings companyId={context.companyId} canManage={canManage} initial={ssoRes.data as any}/></div>
        </article>

        <article className="rounded-2xl border border-slate-200 bg-white shadow-sm lg:col-span-2">
          <div className="flex items-center gap-3 border-b border-slate-200 p-5"><span className="flex h-10 w-10 items-center justify-center rounded-xl bg-cyan-50 text-cyan-700"><ShieldCheck size={20}/></span><div><h2 className="font-black">Confidențialitate & date</h2><p className="text-xs text-slate-500">Export portabil, cereri de ștergere și drepturi GDPR</p></div></div>
          <div className="p-5"><PrivacyControls/></div>
        </article>
        <article className="rounded-2xl border border-slate-200 bg-white shadow-sm lg:col-span-2">
          <div className="flex items-center gap-3 border-b border-slate-200 p-5"><span className="flex h-10 w-10 items-center justify-center rounded-xl bg-cyan-50 text-cyan-700"><ShieldCheck size={20}/></span><div><h2 className="font-black">Acces suport controlat</h2><p className="text-xs text-slate-500">Fereastră temporară, auditată și revocabilă</p></div></div>
          <div className="p-5"><SupportAccessManager canManage={canManage} activeUntil={supportRes.data?.expires_at}/></div>
        </article>

        <article className="rounded-2xl border border-slate-200 bg-white shadow-sm lg:col-span-2">
          <div className="flex items-center gap-3 border-b border-slate-200 p-5"><span className="flex h-10 w-10 items-center justify-center rounded-xl bg-cyan-50 text-cyan-700"><PlugZap size={20}/></span><div><h2 className="font-black">Integrări → Facturare</h2><p className="text-xs text-slate-500">SmartBill, Oblio sau FGO • credentiale criptate • emitere și sincronizare server-side</p></div></div>
          <div className="p-5"><BillingIntegrationForm initial={billingIntegration} canManage={canManage}/></div>
        </article>
      </section>
    </main>
  );
}
