---
name: postgres-sql
description: "PostgreSQL schema design, safe zero-downtime migrations, B-tree/GIN/partial indexing, N+1 query elimination, transaction isolation, and EXPLAIN ANALYZE tuning. Use when designing schemas, writing SQL migrations, or optimizing slow database queries."
license: MIT
metadata:
  author: pluto
  version: "1.0.0"
  category: backend
---

# PostgreSQL & SQL Tuning

Production PostgreSQL rules focused on safe migrations, disciplined indexing, transaction integrity, and measurable query performance.

## When to Activate

- Designing relational tables, foreign keys, constraints, or SQL migrations.
- Diagnosing slow queries, lock contention, N+1 loops, or connection pool exhaustion.

## Core Invariants

1. **Schema & Type Hygiene**
   - Always use `TIMESTAMPTZ` (never bare `TIMESTAMP`), `TEXT` over arbitrary `VARCHAR(255)` (enforce length via `CHECK` constraints when needed), and `NUMERIC` for money—never `FLOAT`/`DOUBLE PRECISION`.
   - Enforce data integrity in the database (`NOT NULL`, `UNIQUE`, `FOREIGN KEY`, `CHECK`), not solely in application validation.
   - Prefer `UUID` (`gen_random_uuid()` / UUIDv7) or `BIGINT GENERATED ALWAYS AS IDENTITY` for primary keys.
2. **Zero-Downtime Migration Safety**
   - Never run `CREATE INDEX` on active large tables without `CONCURRENTLY` (`CREATE INDEX CONCURRENTLY ...`), which avoids blocking writes.
   - Adding a nullable column without a `VOLATILE` default is instant; adding a `NOT NULL` constraint on large existing tables should use `CHECK (...) NOT VALID` followed by `VALIDATE CONSTRAINT` in a separate step.
   - Never drop or rename columns in the same deploy as application code that still queries them (use expand → backfill → contract).
3. **Indexing & Query Discipline**
   - Composite index column order matters: place equality predicates first, range/sort columns second (`(tenant_id, created_at DESC)`).
   - Use partial indexes (`WHERE deleted_at IS NULL`) for sparse active subsets and GIN indexes for `JSONB` / full-text `tsvector` queries.
   - Eliminate N+1 queries with `JOIN`s, `WHERE id = ANY($1)`, or batched `IN` lookups—never run queries inside loops.
4. **Transactions & Connection Pooling**
   - Keep transactions short and never perform external HTTP calls or sleep inside an open `BEGIN ... COMMIT` block.
   - Always inspect real execution plans with `EXPLAIN (ANALYZE, BUFFERS)` before and after adding indexes.

## Anti-Patterns to Avoid

- **`SELECT *` in production code**: Breaks index-only scans and couples code to column additions.
- **Unbounded `OFFSET` pagination on large tables**: Use keyset/cursor pagination (`WHERE (created_at, id) < ($1, $2) ORDER BY created_at DESC, id DESC LIMIT 50`).

## Verification Checklist

```sql
EXPLAIN (ANALYZE, BUFFERS) <query>;
```
