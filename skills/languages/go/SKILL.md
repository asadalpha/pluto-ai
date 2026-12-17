---
name: go
description: "Idiomatic Go (1.22+) engineering covering explicit error wrapping, context propagation, consumer-defined small interfaces, bounded goroutines, and race-checked testing. Use when writing, reviewing, or refactoring Go services, CLIs, or concurrent workers."
license: MIT
metadata:
  author: pluto
  version: "1.0.0"
  category: languages
---

# Go

Idiomatic Go engineering emphasizing explicit error handling, leak-free concurrency, small consumer interfaces, and standard-library-first design.

## When to Activate

- Writing Go HTTP servers, workers, CLIs, or shared internal packages (`internal/`).
- Reviewing goroutine cancellation, channel ownership, error propagation, or test coverage.

## Core Invariants

1. **Explicit Error Wrapping & Inspection**
   - Always check and handle errors immediately; never discard with `_`.
   - Wrap errors with context using `fmt.Errorf("fetch user %s: %w", id, err)` (lowercase, no trailing punctuation, no `"failed to"` noise).
   - Inspect wrapped errors exclusively with `errors.Is` and `errors.As`—never compare `err == ErrSomething` directly.
2. **Context First & Cancellation Discipline**
   - Pass `ctx context.Context` as the first parameter (`func DoWork(ctx context.Context, ...)`) on all I/O, RPC, and DB functions; never store `context.Context` inside a struct.
   - Always `defer cancel()` immediately after `context.WithTimeout` / `context.WithCancel`.
3. **Interfaces at the Consumer**
   - Accept interfaces, return concrete structs. Define small 1–3 method interfaces in the **consuming** package (`type UserStore interface { Get(ctx context.Context, id string) (User, error) }`), not giant interfaces in the implementation package.
4. **Leak-Free Concurrency**
   - Never start a goroutine unless you know how and when it exits (`ctx.Done()`, `errgroup.WithContext`, or closed channel).
   - Bound concurrent fan-out with worker pools or `golang.org/x/sync/errgroup` (`SetLimit`) instead of spawning unbounded goroutines per request item.
   - Protect shared mutable state with `sync.Mutex` / `sync/atomic` or confine ownership to a single goroutine.

## Anti-Patterns to Avoid

- **`panic` for expected runtime errors**: Reserve `panic` strictly for unrecoverable startup/programmer invariant bugs.
- **`init()` side effects or global mutable singletons**: Wire dependencies explicitly in `main()`.
- **Shadowed `err` inside nested scopes or closing channels from receivers**: Only the sender closes a channel.

## Verification Checklist

```bash
gofmt -l .
go vet ./...
go test -race ./...
```
