---
name: typescript
description: Strict TypeScript engineering covering compiler strictness, runtime validation with unknown narrowing, discriminated unions, satisfies, generics, and clean ESM module boundaries. Use when writing, typing, or auditing TypeScript codebases.
license: MIT
metadata:
  author: pluto
  version: "1.0.0"
  category: languages
---

# TypeScript

Zero-`any` TypeScript practices focused on sound type narrowing, maintainable generics, and strict runtime-to-type boundaries.

## When to Activate

- Creating or refactoring `.ts` / `.tsx` modules, shared libraries, API clients, or `tsconfig.json`.
- Replacing unsafe `any` casts, fixing type inference issues, or modeling complex state/API payloads.

## Core Invariants

1. **Compiler Baseline**
   - Enable `"strict": true`, `"noUncheckedIndexedAccess": true`, `"isolatedModules": true`, and `"verbatimModuleSyntax": true` in `tsconfig.json`.
   - Use explicit `import type { ... }` for type-only imports so bundlers and `tsc` strip types cleanly.
2. **Ban `any` and Unsafe Assertions**
   - Never introduce `any` or blind `as Foo` casts to silence errors. Use `unknown` for external inputs (JSON, HTTP responses, `catch (err: unknown)`, `localStorage`) and narrow with type guards or schema validators (`zod`, `valibot`).
   - Account for `undefined` on array/record indexing (`noUncheckedIndexedAccess`).
3. **Discriminated Unions Over Optional Bags**
   - Model mutually exclusive states with tagged unions instead of bags of optional booleans:
     ```ts
     type AsyncState<T> =
       | { status: "idle" }
       | { status: "loading" }
       | { status: "success"; data: T }
       | { status: "error"; error: string };
     ```
   - Add an `assertNever(x: never): never` helper in `switch` default branches to enforce exhaustiveness at compile time.
4. **`satisfies`, `const`, and Readonly Contracts**
   - Prefer `as const` + `satisfies Record<Key, Config>` to validate config maps without widening literal keys to `string`.
   - Mark public object/array inputs `readonly` / `ReadonlyArray<T>` when functions should not mutate caller data.
   - Prefer union string types (`"pending" | "done"`) over runtime `enum`s unless reverse mapping or numeric bitflags are strictly required.

## Anti-Patterns to Avoid

- **`Object.keys(obj)` typed as `(keyof T)[]` via unsafe cast**: Remember extra keys can exist at runtime; iterate `Object.entries` safely or validate keys.
- **`Function` or `{}` types**: Use explicit callable signatures `(...args: never[]) => unknown` or `Record<string, unknown>` / `object`.
- **Over-engineered conditional/mapped generics**: If a type helper takes 5 nested ternaries to read, simplify the runtime data shape first.

## Verification Checklist

```bash
pnpm exec tsc --noEmit
pnpm lint
```
