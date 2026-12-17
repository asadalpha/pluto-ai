---
name: ci-cd
description: "GitHub Actions and CI/CD pipeline engineering covering pinned action SHAs, least-privilege GITHUB_TOKEN permissions, dependency caching, concurrency cancellation, and deterministic lint/type/test/build gates. Use when authoring or hardening workflows."
license: MIT
metadata:
  author: pluto
  version: "1.0.0"
  category: infra
---

# CI/CD & GitHub Actions

Fast, supply-chain-hardened CI/CD workflows built around deterministic lockfile installs, minimal token permissions, and fail-fast verification gates.

## When to Activate

- Creating or updating `.github/workflows/*.yml`, release automation, Docker build/push jobs, or monorepo CI caching.
- Fixing flaky pipelines, slow dependency installs, or workflow security warnings.

## Core Invariants

1. **Least-Privilege Permissions & Supply-Chain Pinning**
   - Declare explicit `permissions: { contents: read }` at workflow top level and elevate per-job only when strictly required (e.g., `id-token: write` for OIDC cloud deploys).
   - Pin third-party actions (`actions/checkout`, `pnpm/action-setup`) to immutable full commit SHAs with version comments (`@<40-char-sha> # v4`) rather than mutable `@main` or floating tags.
   - Never pass untrusted `${{ github.event.pull_request.title }}` or commit messages directly into `run:` shell commands (bind via `env:` variables first to prevent command injection).
2. **Deterministic, Frozen Lockfile Installs**
   - Always install dependencies with frozen lockfiles (`pnpm install --frozen-lockfile`, `npm ci`, `uv sync --frozen`) and set `timeout-minutes` on every job so hung steps never burn runner quotas.
   - Use built-in runner caching (`actions/setup-node` `cache: 'pnpm'`, `astral-sh/setup-uv` `enable-cache: true`) keyed to lockfiles.
3. **Concurrency & Monorepo Path Filtering**
   - Cancel superseded PR runs automatically:
     ```yaml
     concurrency:
       group: ${{ github.workflow }}-${{ github.ref }}
       cancel-in-progress: ${{ github.ref != 'refs/heads/main' }}
     ```
   - Never auto-cancel deploys on `main`.
4. **OIDC Over Long-Lived Static Secrets**
   - Prefer short-lived OIDC federation (AWS IAM Role, GCP Workload Identity, Vercel/Cloudflare tokens scoped per environment) over static root credentials.

## Anti-Patterns to Avoid

- **Using `pull_request_target` with checkout of PR head code**: Grants fork PRs access to repo secrets and write tokens.
- **Skipping lint/typecheck in CI to save 20 seconds**: Fast static gates catch regressions before slow builds/tests run.

## Verification Checklist

```bash
# Validate workflow syntax & shell safety if installed:
actionlint
```
