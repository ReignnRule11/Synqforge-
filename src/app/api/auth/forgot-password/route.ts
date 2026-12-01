import { NextResponse } from "next/server";
import { getRuntimePool } from "@/lib/db/pool";
import { createOpaqueToken, hashOpaqueToken, normalizeEmail } from "@/lib/auth/password";
import { isAuthRateLimited } from "@/lib/auth/rate-limit";
import { sendAccountEmail } from "@/lib/auth/email";

export const runtime = "nodejs";

const genericResponse = () => NextResponse.json({ message: "If the account exists, a reset link will be sent." });

export async function POST(request: Request) {
  let body: unknown;
  try { body = await request.json(); } catch { return genericResponse(); }
  const email = normalizeEmail(body && typeof body === "object" ? (body as Record<string, unknown>).email : null);
  if (await isAuthRateLimited(request, "forgot-password", email, 4, 900)) {
    return NextResponse.json({ message: "If the account exists, a reset link will be sent." }, { status: 202 });
  }
  if (!email) return genericResponse();

  const pool = getRuntimePool();
  const user = await pool.query<{ id: string }>(
    "SELECT id FROM public.user_accounts WHERE email = $1 AND email_verified_at IS NOT NULL LIMIT 1", [email],
  );
  if (user.rows[0]) {
    const token = createOpaqueToken();
    await pool.query(
      `INSERT INTO public.account_tokens (user_id, purpose, token_hash, expires_at)
       VALUES ($1, 'reset_password', $2, now() + interval '30 minutes')`,
      [user.rows[0].id, hashOpaqueToken(token)],
    );
    const origin = process.env.AUTH_URL || new URL(request.url).origin;
    const link = new URL("/reset-password", origin);
    link.searchParams.set("token", token);
    try {
      await sendAccountEmail({
        to: email, subject: "Reset your SynqForge password",
        text: `Reset your password within 30 minutes: ${link.toString()}`,
        html: `<p><a href="${link.toString()}">Reset your SynqForge password</a>. This link expires in 30 minutes.</p>`,
      });
    } catch {
      // Keep the public response indistinguishable from unknown-account requests.
    }
  }
  return genericResponse();
}
