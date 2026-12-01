-- Persistent fixed-window rate limits for public authentication endpoints.
CREATE TABLE IF NOT EXISTS public.auth_rate_limits (
  bucket_key TEXT PRIMARY KEY,
  window_started_at TIMESTAMPTZ NOT NULL,
  request_count INTEGER NOT NULL CHECK (request_count > 0),
  expires_at TIMESTAMPTZ NOT NULL
);
CREATE INDEX IF NOT EXISTS auth_rate_limits_expires_at_idx ON public.auth_rate_limits(expires_at);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.auth_rate_limits TO synqforge_app;
