import { NextResponse } from "next/server";
import { getRuntimePool } from "@/lib/db/pool";
import { hashOpaqueToken, hashPassword } from "@/lib/auth/password";
import { isAuthRateLimited } from "@/lib/auth/rate-limit";

export const runtime = "nodejs";

export async function POST(request: Request) {
  let body: unknown;
  try { body = await request.json(); } catch { return NextResponse.json({ error: "Invalid request." }, { status: 400 }); }
  const record = body && typeof body === "object" ? body as Record<string, unknown> : {};
  const token = record.token;
  const password = record.password;
  if (typeof token !== "string" || token.length < 32 || token.length > 128 || typeof password !== "string" || password.length < 12 || password.length > 128) {
    return NextResponse.json({ error: "Use a valid reset link and a password of 12–128 characters." }, { status: 422 });
  }
  if (await isAuthRateLimited(request, "reset-password", hashOpaqueToken(token), 5, 900)) {
    return NextResponse.json({ error: "Too many reset attempts. Try again later." }, { status: 429, headers: { "Retry-After": "900" } });
  }
  const passwordHash = await hashPassword(password);
  const client = await getRuntimePool().connect();
  try {
    await client.query("BEGIN");
    const result = await client.query<{ user_id: string }>(
      `UPDATE public.account_tokens SET used_at = now()
       WHERE token_hash = $1 AND purpose = 'reset_password' AND used_at IS NULL AND expires_at > now()
       RETURNING user_id`,
      [hashOpaqueToken(token)],
    );
    if (!result.rows[0]) {
      await client.query("ROLLBACK");
      return NextResponse.json({ error: "This reset link is invalid, expired, or already used." }, { status: 400 });
    }
    await client.query("UPDATE public.user_accounts SET password_hash = $1, updated_at = now() WHERE id = $2", [passwordHash, result.rows[0].user_id]);
    await client.query("UPDATE public.account_tokens SET used_at = now() WHERE user_id = $1 AND purpose = 'reset_password' AND used_at IS NULL", [result.rows[0].user_id]);
    await client.query("COMMIT");
    return NextResponse.json({ message: "Password updated. You can now sign in." });
  } catch {
    await client.query("ROLLBACK").catch(() => undefined);
    return NextResponse.json({ error: "Unable to reset your password right now." }, { status: 500 });
  } finally { client.release(); }
}
