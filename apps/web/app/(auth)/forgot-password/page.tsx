import Link from "next/link";
import ForgotPasswordForm from "@/components/auth/forgot-password-form";

export default function ForgotPasswordPage() {
  return <main className="flex min-h-screen items-center justify-center bg-slate-100 p-6"><section className="w-full max-w-md rounded-2xl bg-white p-8 shadow-sm"><p className="text-sm font-black text-cyan-700">WASCO</p><h1 className="mt-2 text-2xl font-black">Resetare parolă</h1><p className="mb-7 mt-2 text-sm leading-6 text-slate-500">Introdu adresa contului. Vei primi un link securizat pentru alegerea unei parole noi.</p><ForgotPasswordForm/><Link href="/login" className="mt-5 block text-center text-sm font-bold text-slate-500">Înapoi la autentificare</Link></section></main>;
}
