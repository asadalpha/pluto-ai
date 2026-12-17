---
name: fastapi
description: Production FastAPI architecture covering async endpoints, Pydantic v2 schemas, lifespan resource management, dependency injection, database session boundaries, and structured error handling. Use when building or reviewing Python FastAPI backends.
license: MIT
metadata:
  author: pluto
  version: "1.0.0"
  category: backend
---

# FastAPI

Production FastAPI engineering focused on clean layering, non-blocking async execution, strict schema boundaries, and reliable lifecycle management.

## When to Activate

- Designing FastAPI routers, Pydantic v2 request/response models, dependencies, or middleware.
- Integrating async SQLAlchemy / PostgreSQL, background jobs, or authentication in FastAPI.

## Core Invariants

1. **Router → Service → Repository Layering**
   - Keep APIRouter handlers thin: parse HTTP inputs via Pydantic/Depends, call a domain service function, and return typed response schemas.
   - Do not put raw SQL queries or multi-step business transactions directly inside route handlers.
2. **Pydantic v2 Schema Separation**
   - Separate request schemas (`UserCreate`), response schemas (`UserRead` with `model_config = ConfigDict(from_attributes=True)`), and ORM/DB models—never return ORM entities directly or expose sensitive columns (`hashed_password`).
   - Always declare `response_model=...` (or return type annotation matching a Pydantic model) on endpoints for automatic output filtering and accurate OpenAPI docs.
3. **Lifespan Over Deprecated Startup Events**
   - Initialize and tear down shared pools (DB engine, Redis, `httpx.AsyncClient`) inside `@asynccontextmanager async def lifespan(app: FastAPI)` rather than `@app.on_event("startup")`.
   - Attach long-lived clients to `app.state` and expose them via typed `Depends(...)` providers.
4. **Sync vs. Async Execution Rules**
   - Use `async def` routes only with genuinely async I/O (`asyncpg`, `httpx.AsyncClient`, async Redis).
   - If a dependency or endpoint must call blocking synchronous I/O (e.g., `psycopg2`, `boto3`, CPU work), declare it as plain `def` so FastAPI runs it in AnyIO's worker threadpool—never block the event loop inside `async def`.
5. **Transaction & Error Discipline**
   - Yield per-request DB sessions from a dependency (`async with session_factory() as session:`) with explicit commit/rollback boundaries.
   - Register centralized exception handlers returning consistent JSON/RFC 9457 Problem Details without leaking stack traces in production.

## Anti-Patterns to Avoid

- **Shared global mutable `Session` across requests**: Causes race conditions and `InvalidRequestError`.
- **`BackgroundTasks` for critical durable work**: In-process `BackgroundTasks` die on pod restart; use a real queue (ARQ, Celery, Dramatiq, or Temporal) for emails, webhooks, or billing.
- **Circular imports between `main.py` and routers**: Group routers in `app/api/routes/` and aggregate in a single `api_router`.

## Verification Checklist

```bash
uv run ruff check .
uv run pytest -q
uv run uvicorn app.main:app --reload
```
