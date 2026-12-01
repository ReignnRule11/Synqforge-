-- Public email/password accounts. Existing workspace membership IDs remain stable UUIDs.
CREATE TABLE IF NOT EXISTS public.user_accounts (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  email TEXT NOT NULL,
  name VARCHAR(120) NOT NULL,
  password_hash TEXT NOT NULL,
  email_verified_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT user_accounts_email_normalized CHECK (email = lower(btrim(email))),
  CONSTRAINT user_accounts_email_length CHECK (char_length(email) BETWEEN 3 AND 254),
  CONSTRAINT user_accounts_name_length CHECK (char_length(btrim(name)) BETWEEN 2 AND 120),
  CONSTRAINT user_accounts_password_hash_length CHECK (char_length(password_hash) BETWEEN 80 AND 200)
);
CREATE UNIQUE INDEX IF NOT EXISTS user_accounts_email_unique ON public.user_accounts(email);

CREATE TABLE IF NOT EXISTS public.account_tokens (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES public.user_accounts(id) ON DELETE CASCADE,
  purpose TEXT NOT NULL CHECK (purpose IN ('verify_email', 'reset_password')),
  token_hash TEXT NOT NULL UNIQUE,
  expires_at TIMESTAMPTZ NOT NULL,
  used_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS account_tokens_user_purpose_idx
  ON public.account_tokens(user_id, purpose, expires_at DESC);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.user_accounts TO synqforge_app;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.account_tokens TO synqforge_app;
