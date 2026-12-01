"use client";
import Link from "next/link";
import { Suspense, useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";

function VerifyEmailContent() {
  const params = useSearchParams();
  const [message, setMessage] = useState("Verifying your email address…");
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    const token = params.get("token");
    if (!token) { setFailed(true); setMessage("This verification link is invalid."); return; }
    fetch("/api/auth/verify-email", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ token }) })
      .then(async response => { const data = await response.json(); if (!response.ok) throw new Error(data.error); setMessage(data.message); })
      .catch(error => { setFailed(true); setMessage(error instanceof Error ? error.message : "Unable to verify this email."); });
  }, [params]);
  return <main className="min-h-screen flex items-center justify-center bg-[#080b14] px-5 text-white"><section className="w-full max-w-md rounded-2xl border border-white/10 bg-white/[0.04] p-8 text-center"><h1 className="text-2xl font-semibold">Email verification</h1><p className={failed ? "mt-4 text-sm text-red-300" : "mt-4 text-sm text-slate-300"}>{message}</p><Link href={failed ? "/signup" : "/signin"} className="mt-6 inline-block rounded-xl bg-violet-500 px-5 py-3 font-semibold">{failed ? "Return to registration" : "Continue to sign in"}</Link></section></main>;
}
export default function VerifyEmailPage() { return <Suspense fallback={<main className="min-h-screen bg-[#080b14] text-white grid place-items-center">Loading…</main>}><VerifyEmailContent /></Suspense>; }
