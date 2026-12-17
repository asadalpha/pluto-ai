---
name: api-design
description: "REST and HTTP API design covering resource modeling, cursor pagination, idempotency keys, RFC 9457 Problem Details errors, rate limiting, and backward-compatible versioning. Use when designing endpoints, OpenAPI contracts, or backend service interfaces."
license: MIT
metadata:
  author: pluto
  version: "1.0.0"
  category: backend
---

# HTTP & REST API Design

Predictable, contract-first HTTP API conventions covering resource modeling, pagination, idempotency, error envelopes, and non-breaking evolution.

## When to Activate

- Designing new HTTP endpoints, OpenAPI specs, webhook payloads, or public/internal service APIs.
- Standardizing error responses, pagination shapes, status codes, or retry/idempotency behavior.

## Core Invariants

1. **Consistent Resource & Method Semantics**
   - Use plural nouns for collections (`/v1/skills`, `/v1/users/{id}`) and standard HTTP verbs: `GET` (safe & idempotent), `POST` (create/action), `PUT` (full idempotent replace), `PATCH` (partial update), `DELETE` (idempotent removal).
   - Return accurate status codes: `200`, `201` (with `Location` header), `204` (empty delete), `400`/`422` (validation), `401` (unauthenticated), `403` (forbidden), `404`, `409` (conflict/duplicate), `429` (rate-limited with `Retry-After`).
2. **Standardized Error Format (RFC 9457)**
   - Return a uniform machine-readable error envelope (`application/problem+json`) with stable `type`, `title`, `status`, `detail`, and optional `errors[]` field-level pointers—never leak stack traces, SQL errors, or internal hostnames.
3. **Pagination, Filtering & Bounds**
   - Cap every list endpoint with a strict default and maximum `limit` (`default=20, max=100`).
   - Prefer opaque cursor pagination (`?cursor=...&limit=20` returning `{ data, nextCursor }`) for growing feeds so inserts do not skip or duplicate items.
4. **Idempotency & Backward Compatibility**
   - Support an `Idempotency-Key` header on state-mutating `POST` operations (payments, orders, webhooks) backed by stored request hashes and responses.
   - Evolve APIs additively: add optional fields freely, never rename/remove existing response fields or tighten validation on live endpoints without a new version (`/v2/...`).

## Anti-Patterns to Avoid

- **Returning `200 OK` with `{ "error": "..." }`**: Breaks HTTP clients, caches, monitoring, and retry logic.
- **Unbounded arrays in list responses**: Always return `{ "data": [...], "nextCursor": "..." }` so adding metadata later is non-breaking.

## Verification Checklist

- Validate OpenAPI schema diffs for breaking field removals or type changes.
- Verify `400`/`401`/`403`/`404`/`429` responses follow the single error envelope.
