import NextAuth from "next-auth";
import Credentials from "next-auth/providers/credentials";
import GitHub from "next-auth/providers/github";
import { githubUserIdToUuid } from "./src/lib/auth/identity";
import { requireVerifiedSessionIdentity } from "./src/lib/auth/session-identity";
import { normalizeEmail, verifyPassword } from "./src/lib/auth/password";
import { isAuthRateLimited } from "./src/lib/auth/rate-limit";
import { getRuntimePool } from "./src/lib/db/pool";

const providers = [
  Credentials({
    id: "credentials",
    name: "Email and password",
    credentials: {
      email: { label: "Email", type: "email" },
      password: { label: "Password", type: "password" },
    },
    async authorize(credentials, request) {
      const email = normalizeEmail(credentials?.email);
      const password = credentials?.password;
      if (!email || typeof password !== "string" || password.length > 128) return null;
      if (await isAuthRateLimited(request, "sign-in", email, 10, 900)) return null;
      const result = await getRuntimePool().query<{
        id: string; email: string; name: string; password_hash: string; email_verified_at: Date | null;
      }>(
        `SELECT id, email, name, password_hash, email_verified_at
         FROM public.user_accounts WHERE email = $1 LIMIT 1`,
        [email],
      );
      const account = result.rows[0];
      if (!account || !account.email_verified_at) return null;
      if (!(await verifyPassword(password, account.password_hash))) return null;
      return { id: account.id, email: account.email, name: account.name };
    },
  }),
  ...(process.env.AUTH_GITHUB_ID && process.env.AUTH_GITHUB_SECRET ? [GitHub] : []),
];

export const { handlers, auth, signIn, signOut } = NextAuth({
  trustHost: true,
  providers,
  session: { strategy: "jwt" },
  pages: { signIn: "/signin" },
  callbacks: {
    async jwt({ token, user, account }) {
      if (account?.provider === "github" && user?.id) token.sub = githubUserIdToUuid(user.id);
      else if (account?.provider === "credentials" && user?.id) token.sub = user.id;
      return token;
    },
    async session({ session, token }) {
      if (!session.user) throw new Error("Verified session user is missing.");
      session.user.id = requireVerifiedSessionIdentity(token.sub);
      return session;
    },
  },
});
