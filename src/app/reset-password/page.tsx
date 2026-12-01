"use client";
import Link from "next/link";
import { FormEvent, Suspense, useState } from "react";
import { useSearchParams } from "next/navigation";

function ResetPasswordForm() {
  const params = useSearchParams();
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault(); setBusy(true); setError(""); setMessage("");
    try {
      const r = await fetch("/api/auth/reset-password", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ token: params.get("token"), password: new FormData(e.currentTarget).get("password") }) });
      const d = await r.json();
      if (!r.ok) setError(d.error || "Unable to reset password."); else setMessage(d.message);
    } catch { setError("Network error. Please try again."); } finally { setBusy(false); }
  }
  return <main className="min-h-screen flex items-center justify-center bg-[#080b14] px-5 text-white"><section className="w-full max-w-md rounded-2xl border border-white/10 bg-white/[0.04] p-8"><h1 className="text-2xl font-semibold">Choose a new password</h1><form onSubmit={submit} className="mt-7 space-y-4"><input name="password" type="password" autoComplete="new-password" minLength={12} maxLength={128} required placeholder="New password (12+ characters)" className="w-full rounded-xl border border-white/15 bg-black/30 px-4 py-3 text-white"/>{error&&<p role="alert" className="text-sm text-red-300">{error}</p>}{message&&<p role="status" className="text-sm text-emerald-300">{message}</p>}<button disabled={busy} className="w-full rounded-xl bg-violet-500 px-4 py-3 font-semibold disabled:opacity-60">{busy?"Updating…":"Update password"}</button></form><p className="mt-6 text-center text-sm"><Link href="/signin" className="text-violet-300">Back to sign in</Link></p></section></main>;
}
export default function ResetPasswordPage() { return <Suspense fallback={<main className="min-h-screen bg-[#080b14] text-white grid place-items-center">Loading…</main>}><ResetPasswordForm /></Suspense>; }
