import Link from "next/link";
import { WifiOff } from "lucide-react";

export default function OfflinePage() {
  return (
    <main className="flex min-h-screen items-center justify-center bg-slate-100 p-6">
      <div className="w-full max-w-md rounded-3xl border border-slate-200 bg-white p-8 text-center shadow-sm">
        <span className="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl bg-slate-950 text-cyan-300"><WifiOff size={30} /></span>
        <h1 className="mt-5 text-2xl font-black">Ești offline</h1>
        <p className="mt-2 text-sm leading-6 text-slate-600">WASCO păstrează shell-ul aplicației disponibil. Datele care necesită serverul se vor sincroniza când revine conexiunea.</p>
        <Link href="/mobil" className="mt-6 inline-flex h-11 items-center justify-center rounded-xl bg-cyan-400 px-5 text-sm font-black text-slate-950">Încearcă din nou</Link>
      </div>
    </main>
  );
}
