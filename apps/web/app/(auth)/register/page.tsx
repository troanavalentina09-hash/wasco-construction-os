import Link from "next/link";
import RegisterForm from "@/components/auth/register-form";

function safeNext(value?: string) {
  return value && value.startsWith("/") && !value.startsWith("//") ? value : "/onboarding";
}

export default async function RegisterPage({ searchParams }: { searchParams: Promise<{ next?: string }> }) {
  const query = await searchParams;
  const nextPath = safeNext(query.next);
  return (
    <main className="flex min-h-screen items-center justify-center bg-slate-100 p-6">
      <div className="w-full max-w-md rounded-2xl bg-white p-8 shadow-sm">
        <p className="text-sm font-black text-cyan-700">WASCO</p>
        <h1 className="mt-2 text-3xl font-black">Creează cont</h1>
        <p className="mb-8 mt-2 text-slate-500">Contul tău de lucru în WASCO.</p>
        <RegisterForm nextPath={nextPath} />
        <p className="mt-5 text-center text-sm text-slate-500">Ai deja cont? <Link href={`/login?next=${encodeURIComponent(nextPath)}`} className="font-bold text-cyan-700">Autentifică-te</Link></p>
        <div className="mt-4 flex justify-center gap-4 text-xs text-slate-400"><Link href="/pricing">Prețuri</Link><Link href="/legal/privacy">Confidențialitate</Link></div>
      </div>
    </main>
  );
}
