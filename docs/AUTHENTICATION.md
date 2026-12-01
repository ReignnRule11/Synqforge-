# Authentication and Verified Identity

## Public account access

SynqForge supports email/password accounts as the primary sign-in method. GitHub OAuth is optional and is registered only when both `AUTH_GITHUB_ID` and `AUTH_GITHUB_SECRET` are configured.

Public routes:
- `/signup`: create an account with a name, email address, and password (12–128 characters).
- `/signin`: sign in with email/password; GitHub is shown only when configured.
- `/verify-email`: consume a single-use email-verification token.
- `/forgot-password` and `/reset-password`: request and consume a single-use password-reset token.

Passwords are stored as salted scrypt hashes; plaintext passwords are never persisted. Verification and reset tokens are random opaque values; only SHA-256 token digests are stored. Verification tokens expire after 24 hours and password-reset tokens after 30 minutes. Credentials sign-in is denied until the email address is verified.

## Required server configuration

- `AUTH_SECRET`: high-entropy Auth.js secret.
- `AUTH_URL`: canonical public application origin.
- `DATABASE_URL`: PostgreSQL connection string for the restricted application runtime role.
- `RESEND_API_KEY`: Resend API key for transactional verification and password-reset messages.
- `AUTH_EMAIL_FROM`: sender address verified with the email delivery provider.
- `AUTH_GITHUB_ID` and `AUTH_GITHUB_SECRET`: optional GitHub OAuth credentials.

Email verification and password recovery are not operational until Resend and a verified sender are configured. Do not put secrets in source control or expose them to client-side code.

For GitHub OAuth, register `https://YOUR_HOST/api/auth/callback/github` as the OAuth callback URL.

## Database and identity model

Migration `0005_email_password_accounts.sql` creates `user_accounts` and `account_tokens` and grants the restricted `synqforge_app` runtime role the required account-table privileges. Credentials sign-in uses the account UUID as the verified Auth.js session subject. GitHub OAuth retains its deterministic UUIDv5 provider identity mapping. Both identity types are validated before use by the authenticated database boundary.

Workspace membership continues to use UUID user IDs. Each newly registered account can create its own workspace through the existing authenticated workspace bootstrap endpoint; no browser-supplied user ID or role is trusted.

## Session-to-database boundary

The server-only `withCurrentUserTransaction` entry point calls Auth.js `auth()`, validates the session identity, obtains the restricted runtime pool, and invokes the transaction adapter. PostgreSQL RLS remains authoritative for workspace and project access. The runtime database role must not own application tables or have `BYPASSRLS`.

## Live verification boundary

Automated identity, transaction, and RLS tests cover deterministic fixtures. They do not prove live email delivery, real password sign-in, GitHub OAuth exchange, or deployed browser behavior. Those require environment configuration and end-to-end verification against the deployed application.
