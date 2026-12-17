---
name: auth-security
description: "Application authentication and security hardening covering session/JWT handling, Argon2id password hashing, OAuth2 PKCE, RBAC and IDOR authorization checks, CSRF protection, and OWASP Top 10 defenses. Use when implementing auth, permissions, or security reviews."
license: MIT
metadata:
  author: pluto
  version: "1.0.0"
  category: backend
---

# Auth & Application Security

Defense-in-depth authentication and authorization rules eliminating common OWASP vulnerabilities, broken object-level checks, and token leakage.

## When to Activate

- Implementing login, sessions, JWTs, OAuth2/OIDC, API keys, password resets, or role/tenant authorization.
- Auditing endpoints, file uploads, cookies, webhooks, or secret management for security flaws.

## Core Invariants

1. **Authorization on Every Server Boundary (No IDOR)**
   - Authenticate **and** verify object ownership/tenant membership (`WHERE id = $1 AND org_id = $2`) on every Route Handler, Server Action, and API endpoint—never trust client-supplied `userId`, `role`, or `orgId`.
   - Enforce deny-by-default authorization: unauthenticated or missing permissions must fail closed (`401`/`403`).
2. **Sessions, Cookies & Tokens**
   - For browser apps, prefer server-verified `HttpOnly`, `Secure`, `SameSite=Lax` (or `Strict`) cookies over storing long-lived JWTs in `localStorage`.
   - When issuing JWTs: use short expiration (`5–15 min` access tokens), validate `alg` explicitly (reject `alg: none` and asymmetric/HMAC confusion), and verify `iss`, `aud`, and `exp`.
   - Never store raw API keys or refresh tokens in the database—store a cryptographic SHA-256 hash and compare with constant-time `timingSafeEqual`.
3. **Password Hashing & Brute-Force Protection**
   - Hash passwords exclusively with `Argon2id` (preferred) or `bcrypt` (cost >= 12) using per-user salts—never MD5, SHA-1, or bare SHA-256.
   - Rate-limit login, OTP, and password-reset endpoints by IP + account identifier and return generic responses on failed logins/resets to prevent user enumeration.
4. **Input, Injection & Webhook Safety**
   - Parameterize every SQL query (`$1`, `?`, ORM bindings)—never concatenate user input into SQL, shell commands, or HTML (`dangerouslySetInnerHTML` without strict sanitization).
   - Verify incoming webhooks (Stripe, GitHub, Slack) with HMAC signature + timestamp tolerance before parsing business logic.

## Anti-Patterns to Avoid

- **Checking permissions only in UI or `proxy.ts`/middleware**: Always enforce authorization where data is read or mutated.
- **Leaking secrets in git, logs, or `NEXT_PUBLIC_*`/`EXPO_PUBLIC_*` client env vars**: Redact `Authorization`, `Cookie`, and tokens in structured logs.

## Verification Checklist

- Confirm unauthorized (`401`) and cross-tenant (`403`/`404`) tests exist for every protected endpoint.
- Audit repo with secret scanning (`gitleaks` / `git diff`) and dependency audit (`pnpm audit` / `uv pip audit`).
