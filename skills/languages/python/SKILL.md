---
name: python
description: Modern Python 3.12+ engineering patterns covering strict type hints, uv and pyproject packaging, async/await concurrency, Pydantic v2 validation boundaries, and pytest verification. Use when writing, refactoring, or debugging Python services, CLIs, or libraries.
license: MIT
metadata:
  author: pluto
  version: "1.0.0"
  category: languages
---

# Python

Production-grade Python 3.12+ rules focused on type safety, predictable concurrency, and clean dependency hygiene.

## When to Activate

- Authoring or refactoring Python modules, CLIs, libraries, or async workers.
- Configuring `pyproject.toml`, `uv`, `ruff`, or `mypy`/`pyright`.
- Reviewing error handling, resource lifetimes, or concurrency boundaries.

## Core Invariants

1. **Package & Tooling Discipline**
   - Standardize on `pyproject.toml` (`[project]`) and `uv` (`uv sync`, `uv run`) instead of ad-hoc `pip install` or `requirements.txt` drift.
   - Enforce `ruff check` + `ruff format` and strict type checking (`pyright` or `mypy --strict`).
2. **Modern Type Annotations (3.12+)**
   - Use built-in generics (`list[str]`, `dict[str, int]`), union syntax (`str | None`), `Protocol` for structural interfaces, and `TypedDict` / `@dataclass(frozen=True, slots=True)` for structured records.
   - Annotate every public function signature and return type; avoid untyped `dict[str, Any]` beyond parsing boundaries.
3. **Validate at the Boundary**
   - Parse untrusted external payloads (HTTP, JSON, env vars, queues) once at system entry with Pydantic v2 (`model_validate`) or explicit validators; pass typed domain objects internally.
   - Use `pydantic-settings` for environment configuration and fail fast at startup if required vars are missing.
4. **Structured Concurrency & Resource Lifetimes**
   - Always manage files, HTTP clients, and DB connections with `with` / `async with` context managers (`httpx.AsyncClient`, `aiofiles`).
   - Prefer `asyncio.TaskGroup` over fire-and-forget `create_task` so exceptions cancel sibling tasks and propagate cleanly.
   - Never call blocking I/O (`time.sleep`, `requests.get`, sync DB drivers) inside `async def` functions; offload CPU-bound or sync code via `asyncio.to_thread` or a process pool.

## Anti-Patterns to Avoid

- **Mutable default arguments**: Never write `def fn(items: list[str] = [])`; use `items: list[str] | None = None` or `field(default_factory=list)`.
- **Bare `except:` or swallowed `except Exception:`**: Catch specific exception classes and either handle, translate with `raise DomainError(...) from exc`, or log with context and re-raise.
- **`os.path` string concatenation**: Use `pathlib.Path` for all filesystem paths.
- **Unbounded `asyncio.gather`**: Bound fan-out concurrency with `asyncio.Semaphore` when calling external APIs.

## Verification Checklist

```bash
uv run ruff check .
uv run ruff format --check .
uv run pyright
uv run pytest -q
```
