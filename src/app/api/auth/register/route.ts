import { NextResponse } from "next/server";
import { getRuntimePool } from "@/lib/db/pool";
import { createOpaqueToken, hashOpaqueToken, hashPassword, normalizeEmail } from "@/lib/auth/password";
import { sendAccountEmail } from "@/lib/auth/email";

export const runtime = "nodejs";

export async function POST(request: Request) {
  let body: unknown;
  try { body = await request.json(); } catch { return NextResponse.json({ error: "Invalid request." }, { status: 400 }); }
  const record = body && typeof body === "object" ? body as Record<string, unknown> : {};
  const email = normalizeEmail(record.email);
  const name = typeof record.name === "string" ? record.name.trim() : "";
  const password = typeof record.password === "string" ? record.password : "";
  if (!email || name.length < 2 || name.length > 120 || password.length < 12 || password.length > 128) {
    return NextResponse.json({ error: "Enter a valid name and email. Passwords must be 12–128 characters." }, { status: 422 });
  }

  const pool = getRuntimePool();
  const passwordHash = await hashPassword(password);
  const token = createOpaqueToken();
  const tokenHash = hashOpaqueToken(token);
  const client = await pool.connect();
  let userId: string;
  try {
    await client.query("BEGIN");
    const inserted = await client.query<{ id: string }>(
      `INSERT INTO public.user_accounts (email, name, password_hash)
       VALUES ($1, $2, $3)
       ON CONFLICT (email) DO NOTHING
       RETURNING id`,
      [email, name, passwordHash],
    );
    if (!inserted.rows[0]) {
      await client.query("ROLLBACK");
      return NextResponse.json({ error: "An account with that email may already exist. Sign in or request a password reset." }, { status: 409 });
    }
    userId = inserted.rows[0].id;
    await client.query(
      `INSERT INTO public.account_tokens (user_id, purpose, token_hash, expires_at)
       VALUES ($1, 'verify_email', $2, now() + interval '24 hours')`,
      [userId, tokenHash],
    );
    await client.query("COMMIT");
  } catch {
    await client.query("ROLLBACK").catch(() => undefined);
    return NextResponse.json({ error: "Unable to create your account right now." }, { status: 500 });
  } finally { client.release(); }

  const origin = process.env.AUTH_URL || new URL(request.url).origin;
  const link = new URL("/verify-email", origin);
  link.searchParams.set("token", token);
  try {
    await sendAccountEmail({
      to: email,
      subject: "Verify your SynqForge account",
      text: `Verify your email within 24 hours: ${link.toString()}`,
      html: `<p>Welcome to SynqForge.</p><p><a href="${link.toString()}">Verify your email address</a>. This link expires in 24 hours.</p>`,
    });
  } catch {
    return NextResponse.json({ error: "Your account was created, but verification email delivery is not configured. Contact the workspace administrator." }, { status: 503 });
  }
  return NextResponse.json({ message: "Account created. Check your email to verify your address before signing in." }, { status: 201 });
}
