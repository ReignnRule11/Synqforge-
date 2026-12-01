import "server-only";
import { createHash } from "node:crypto";
import { getRuntimePool } from "@/lib/db/pool";

/**
 * Persistent fixed-window limiter shared by serverless instances.
 * Only keyed digests are stored; raw IPs, emails, and tokens are not persisted.
 */
export async function isAuthRateLimited(
  request: Request,
  scope: string,
  identity: string | null,
  limit: number,
  windowSeconds: number,
): Promise<boolean> {
  // Trust the platform-provided client IP header only; do not accept a client-spoofable forwarded chain.
  const ip = request.headers.get("x-real-ip") || "unavailable";
  const values = [scope + ":ip:" + ip];
  if (identity) values.push(scope + ":identity:" + identity.toLowerCase());
  const keys = values.map((value) => createHash("sha256").update(value, "utf8").digest("hex"));
  const pool = getRuntimePool();
  const result = await pool.query<{ limited: boolean }>(
    "WITH input_keys AS (SELECT unnest($1::text[]) AS bucket_key), updated AS (" +
    " INSERT INTO public.auth_rate_limits (bucket_key, window_started_at, request_count, expires_at)" +
    " SELECT bucket_key, now(), 1, now() + ($2::int * interval '1 second') FROM input_keys" +
    " ON CONFLICT (bucket_key) DO UPDATE SET" +
    " window_started_at = CASE WHEN auth_rate_limits.window_started_at + ($2::int * interval '1 second') <= now() THEN now() ELSE auth_rate_limits.window_started_at END," +
    " request_count = CASE WHEN auth_rate_limits.window_started_at + ($2::int * interval '1 second') <= now() THEN 1 ELSE auth_rate_limits.request_count + 1 END," +
    " expires_at = now() + ($2::int * interval '1 second') RETURNING request_count)" +
    " SELECT COALESCE(bool_or(request_count > $3::int), false) AS limited FROM updated",
    [keys, windowSeconds, limit],
  );
  // Opportunistic bounded cleanup; request limiting does not depend on cleanup.
  await pool.query("DELETE FROM public.auth_rate_limits WHERE bucket_key IN (" +
    "SELECT bucket_key FROM public.auth_rate_limits WHERE expires_at < now() ORDER BY expires_at LIMIT 100)",
  );
  return result.rows[0]?.limited ?? true;
}