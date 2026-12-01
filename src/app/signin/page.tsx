import { signIn } from "../../../auth";
import Link from "next/link";

export default function SignInPage() {
  async function emailSignIn(formData: FormData) {
    "use server";
    await signIn("credentials", { email: formData.get("email"), password: formData.get("password"), redirectTo: "/" });
  }
  async function githubSignIn() {
    "use server";
    await signIn("github", { redirectTo: "/" });
  }
  return (
    <main className="min-h-screen flex items-center justify-center bg-[#080b14] px-5 py-10 text-white">
      <section className="w-full max-w-md rounded-2xl border border-white/10 bg-white/[0.04] p-8 shadow-2xl">
        <div className="mb-6 flex items-center gap-3"><div className="grid h-11 w-11 place-items-center rounded-xl bg-violet-500/20 text-xl font-bold text-violet-200">S</div><div><h1 className="text-xl font-semibold">SynqForge</h1><p className="text-xs tracking-widest text-slate-400">FROM IDEA TO INDUSTRY</p></div></div>
        <h2 className="text-2xl font-semibold">Welcome back</h2><p className="mt-2 text-sm leading-6 text-slate-400">Sign in to continue to your workspace.</p>
        <form action={emailSignIn} className="mt-7 space-y-4">
          <label className="block text-sm text-slate-300">Email address<input name="email" type="email" autoComplete="email" required className="mt-2 w-full rounded-xl border border-white/15 bg-black/30 px-4 py-3 text-white outline-none focus:border-violet-400" /></label>
          <label className="block text-sm text-slate-300">Password<input name="password" type="password" autoComplete="current-password" required className="mt-2 w-full rounded-xl border border-white/15 bg-black/30 px-4 py-3 text-white outline-none focus:border-violet-400" /></label>
          <div className="text-right"><Link href="/forgot-password" className="text-sm text-violet-300">Forgot password?</Link></div>
          <button className="w-full rounded-xl bg-violet-500 px-4 py-3 font-semibold text-white hover:bg-violet-400" type="submit">Sign in with email</button>
        </form>
        <div className="my-6 flex items-center gap-3 text-xs uppercase tracking-wider text-slate-500"><span className="h-px flex-1 bg-white/10" />or<span className="h-px flex-1 bg-white/10" /></div>
        {process.env.AUTH_GITHUB_ID && process.env.AUTH_GITHUB_SECRET ? <form action={githubSignIn}><button className="w-full rounded-xl border border-white/20 px-4 py-3 font-semibold hover:bg-white/10" type="submit">Continue with GitHub</button></form> : <p className="text-center text-xs text-slate-500">GitHub sign-in is currently unavailable.</p>}
        <p className="mt-7 text-center text-sm text-slate-400">New to SynqForge? <Link href="/signup" className="font-semibold text-violet-300">Create an account</Link></p>
        <p className="mt-5 text-center text-xs leading-5 text-slate-500">Your account and workspaces are protected by server-verified sessions and tenant isolation.</p>
      </section>
    </main>
  );
}
