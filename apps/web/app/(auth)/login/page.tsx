import Link from "next/link";
import LoginForm from "@/components/auth/login-form";

function safeNext(value?: string) {
  return value && value.startsWith("/") && !value.startsWith("//") ? value : "/dashboard";
}

export default async function LoginPage({ searchParams }: { searchParams: Promise<{ next?: string }> }) {
  const query = await searchParams;
  const nextPath = safeNext(query.next);
  return (
    <main className="flex min-h-screen items-center justify-center bg-slate-100 p-6">
      <div className="w-full max-w-md rounded-2xl bg-white p-8 shadow-sm">
        <p className="text-sm font-black text-cyan-700">WASCO</p>
        <h1 className="mt-2 text-3xl font-black">Autentificare</h1>
        <p className="mb-8 mt-2 text-slate-500">Bine ai revenit.</p>
        <LoginForm nextPath={nextPath} />
        <div className="mt-5 flex items-center justify-between text-sm">
          <Link href={`/register?next=${encodeURIComponent(nextPath)}`} className="font-bold text-cyan-700">Creează cont</Link>
          <Link href="/forgot-password" className="font-semibold text-slate-500">Ai uitat parola?</Link>
        </div>
        <div className="mt-4 flex justify-center gap-4 text-xs text-slate-400"><Link href="/pricing">Prețuri</Link><Link href="/legal/privacy">Confidențialitate</Link></div>
      </div>
    </main>
  );
}
