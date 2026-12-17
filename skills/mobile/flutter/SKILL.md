---
name: flutter
description: Flutter and Dart architecture covering immutable widget composition, Riverpod/state separation, sliver and list performance, safe async BuildContext handling, and responsive multi-platform UI. Use when building or optimizing Flutter mobile, web, or desktop apps.
license: MIT
metadata:
  author: pluto
  version: "1.0.0"
  category: mobile
---

# Flutter

High-frame-rate Flutter and Dart architecture focused on shallow widget trees, clean state boundaries, and jank-free rendering.

## When to Activate

- Creating or refactoring Flutter screens, widgets, Dart packages, state providers, or navigation (`go_router`).
- Debugging rebuild storms, frame drops, `BuildContext` across async gaps, or layout overflows.

## Core Invariants

1. **Composition Over Helper Methods**
   - Extract sub-trees into dedicated `StatelessWidget` / `StatefulWidget` classes with `const` constructors instead of `_buildSection()` helper methods, so Flutter skips unnecessary element rebuilds and isolates `BuildContext` scopes.
   - Use `const` constructors wherever widget parameters are compile-time constant.
2. **State & Side-Effect Isolation**
   - Keep business logic, API calls, and persistence in controllers/notifiers (e.g., Riverpod `AsyncNotifier` or BLoC)—widgets render state and dispatch intents only.
   - Scope listeners tightly (`ref.watch(provider.select((s) => s.field))` or `BlocSelector`) so a single field update does not rebuild an entire page.
   - Always check `if (!context.mounted) return;` before using `BuildContext` (`Navigator`, `ScaffoldMessenger`, `Theme`) after any `await`.
3. **Scroll & Layout Performance**
   - Use `ListView.builder` / `SliverList.builder` (lazy) instead of `Column` inside `SingleChildScrollView` for dynamic or long lists.
   - Never pass unbounded height/width inside flex parents without `Expanded`, `Flexible`, or explicit constraints; wrap `IntrinsicWidth`/`IntrinsicHeight` only as a last resort.
   - Avoid expensive `Opacity` widgets in hot animations—use `FadeTransition` or color alpha instead, and avoid `saveLayer()` triggers (`Clip` with heavy `clipBehavior`) on every scrolling item unless needed.
4. **Dart Null-Safety & Resource Disposal**
   - Dispose every `TextEditingController`, `ScrollController`, `AnimationController`, and `StreamSubscription` inside `State.dispose()` (or `ref.onDispose` when managed in providers).
   - Enable `flutter_lints` / `very_good_analysis` and run `dart format` consistently.

## Anti-Patterns to Avoid

- **Creating `Future`s directly inside `build()`**: Triggers re-execution on every rebuild; cache the `Future` in `initState` or manage via a state provider.
- **Mutating state inside `build()` or calling `setState()` synchronously during layout**: Causes framework assertions and infinite rebuild loops.

## Verification Checklist

```bash
dart format --output=none --set-exit-if-changed .
flutter analyze
flutter test
```
