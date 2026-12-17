---
name: docker
description: Production Docker and Compose standards covering multi-stage builds, layer caching order, non-root runtime users, minimal base images, signal handling, healthchecks, and .dockerignore hygiene. Use when authoring or auditing Dockerfiles and compose stacks.
license: MIT
metadata:
  author: pluto
  version: "1.0.0"
  category: infra
---

# Docker

Minimal, reproducible, secure container builds and Compose orchestration with fast CI caching and safe signal handling.

## When to Activate

- Writing or optimizing a `Dockerfile`, `compose.yaml` / `docker-compose.yml`, or `.dockerignore`.
- Debugging bloated image sizes, broken layer caches, zombie PID 1 processes, or container permission errors.

## Core Invariants

1. **Multi-Stage Builds & Minimal Runtime**
   - Separate build dependencies (`builder` stage with compilers/devDependencies) from the final runtime stage (`slim`, `alpine`, or `distroless`), copying only compiled artifacts or pruned production dependencies.
   - Pin major/minor digests or explicit tags (`node:22-bookworm-slim`, `python:3.12-slim`)—never float `:latest` in production Dockerfiles.
2. **Cache-Friendly Layer Ordering & `.dockerignore`**
   - Always create a `.dockerignore` excluding `.git`, `node_modules`, `.venv`, `__pycache__`, `.next`, `dist`, and `.env*` so build context stays tiny and secrets never leak into image layers.
   - Copy lockfiles and dependency manifests (`package.json`, `pnpm-lock.yaml`, `pyproject.toml`, `uv.lock`) and install dependencies **before** `COPY . .` so source edits do not bust dependency cache layers.
   - Combine `apt-get update && apt-get install -y --no-install-recommends ... && rm -rf /var/lib/apt/lists/*` in one `RUN` layer (and clean cache mounts via `--mount=type=cache`).
3. **Security & Non-Root Execution**
   - Never run app processes as `root` inside the final image: create and switch to an unprivileged `USER` (`appuser` / UID `10001` or built-in `node` user) after setting file ownership (`COPY --chown=...`).
   - Never bake API keys, `.env` files, or SSH keys into `ENV`, `ARG`, or `COPY` layers (use runtime env/secrets or BuildKit `--mount=type=secret`).
4. **PID 1 Signals & Compose Reliability**
   - Always use exec-form `ENTRYPOINT` / `CMD` (`["node", "server.js"]`), never shell-form (`CMD node server.js`), so `SIGTERM` reaches the process directly for graceful shutdown.
   - Define `HEALTHCHECK` probes and `depends_on: { db: { condition: service_healthy } }` in `compose.yaml` instead of fragile `sleep` loops.

## Anti-Patterns to Avoid

- **Running `npm install` instead of `npm ci` / `pnpm install --frozen-lockfile` / `uv sync --frozen`**: Produces non-reproducible builds.
- **Unbounded container logs**: Set log rotation (`max-size`, `max-file`) or emit structured JSON to stdout/stderr.

## Verification Checklist

```bash
docker build --no-cache -t app:check .
docker history app:check
docker compose config -q
```
