import { NextResponse } from "next/server";
import { getRuntimePool } from "@/lib/db/pool";
import { hashOpaqueToken } from "@/lib/auth/password";
import { isAuthRateLimited } from "@/lib/auth/rate-limit";

export const runtime = "nodejs";

export async function POST(request: Request) {
  let body: unknown;
  try { body = await request.json(); } catch { return NextResponse.json({ error: "Invalid request." }, { status: 400 }); }
  const token = body && typeof body === "object" && "token" in body ? (body as { token?: unknown }).token : null;
  if (typeof token !== "string" || token.length < 32 || token.length > 128) {
    return NextResponse.json({ error: "This verification link is invalid or expired." }, { status: 400 });
  }
  if (await isAuthRateLimited(request, "verify-email", hashOpaqueToken(token), 10, 900)) {
    return NextResponse.json({ error: "Too many verification attempts. Try again later." }, { status: 429, headers: { "Retry-After": "900" } });
  }
  const client = await getRuntimePool().connect();
  try {
    await client.query("BEGIN");
    const result = await client.query<{ user_id: string }>(
      `UPDATE public.account_tokens SET used_at = now()
       WHERE token_hash = $1 AND purpose = 'verify_email' AND used_at IS NULL AND expires_at > now()
       RETURNING user_id`,
      [hashOpaqueToken(token)],
    );
    if (!result.rows[0]) {
      await client.query("ROLLBACK");
      return NextResponse.json({ error: "This verification link is invalid, expired, or already used." }, { status: 400 });
    }
    await client.query("UPDATE public.user_accounts SET email_verified_at = COALESCE(email_verified_at, now()), updated_at = now() WHERE id = $1", [result.rows[0].user_id]);
    await client.query("COMMIT");
    return NextResponse.json({ message: "Email verified. You can now sign in." });
  } catch {
    await client.query("ROLLBACK").catch(() => undefined);
    return NextResponse.json({ error: "Unable to verify this email right now." }, { status: 500 });
  } finally { client.release(); }
}
