---
name: kotlin
description: Idiomatic Kotlin engineering covering null-safety, sealed hierarchies, structured coroutines and Flow, immutable domain modeling, and Gradle Kotlin DSL hygiene. Use when writing or reviewing Kotlin code for Android, Ktor, JVM services, or Kotlin Multiplatform.
license: MIT
metadata:
  author: pluto
  version: "1.0.0"
  category: languages
---

# Kotlin

Idiomatic Kotlin rules prioritizing compile-time safety, structured concurrency, and concise domain modeling across JVM, Android, and KMP.

## When to Activate

- Writing or refactoring Kotlin classes, coroutines, Flows, or Gradle build scripts (`build.gradle.kts`).
- Modeling state machines, API responses, or asynchronous streams.
- Reviewing nullability, thread-safety, or cancellation behavior.

## Core Invariants

1. **Strict Null-Safety**
   - Never use `!!` in production code. Use safe calls (`?.`), Elvis early returns (`?: return` / `?: throw ...`), `requireNotNull(x) { "reason" }`, or smart-castable local `val`s.
   - Annotate Java interop boundaries (`@Nullable`/`@NonNull`) or convert platform types (`T!`) immediately at the boundary.
2. **Algebraic Domain Models**
   - Represent finite states and outcomes with `sealed interface` / `sealed class` + `data object` / `data class`, and handle them via exhaustive `when` expressions (never add a catch-all `else` branch on sealed types you want compiler-checked).
   - Use `@JvmInline value class` for strongly typed IDs (`UserId`, `Token`) when avoiding primitive obsession.
   - Prefer immutable collections (`List`, `Set`, `Map`) and `data class` `copy()` over mutable shared state.
3. **Structured Coroutines & Flow**
   - Pass explicit `CoroutineDispatcher`s via injection (`IoDispatcher`, `DefaultDispatcher`) rather than hardcoding `Dispatchers.IO` deep in domain logic.
   - Never use `GlobalScope`. Scope work to lifecycle-owned or injected `CoroutineScope`s.
   - Always rethrow `CancellationException` when catching `Throwable` or `Exception` inside `suspend` functions (`if (e is CancellationException) throw e`), or use `runCatching` carefully without swallowing cancellation.
   - Expose read-only `StateFlow<UiState>` / `Flow<Event>` from state holders; keep `MutableStateFlow` private.
4. **Scoped Functions & Readability**
   - Use `let` for null-checked transformations, `apply` for object configuration, `also` for side effects (logging), and `with` for grouping calls on a receiver. Avoid nesting multiple scope functions (`?.let { ... apply { ... } }`).

## Anti-Patterns to Avoid

- **Swallowing `CancellationException`**: Breaks structured cancellation and leaks background jobs.
- **Exposing `MutableStateFlow` or `MutableList` publicly**: Leaks mutation invariants across module boundaries.
- **Overusing `lateinit var`**: Prefer constructor injection or `by lazy` for deterministic initialization.

## Verification Checklist

```bash
./gradlew test
./gradlew lint
# If ktlint / detekt is configured:
./gradlew ktlintCheck detekt
```
