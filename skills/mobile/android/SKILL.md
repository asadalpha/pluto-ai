---
name: android
description: Modern Android engineering with Jetpack Compose, unidirectional data flow (MVI/MVVM), StateFlow lifecycle collection, Hilt DI, Room/DataStore persistence, and runtime permissions. Use when building or reviewing Android Kotlin applications.
license: MIT
metadata:
  author: pluto
  version: "1.0.0"
  category: mobile
---

# Android & Jetpack Compose

Modern Android development standards built around declarative Jetpack Compose UI, lifecycle-aware state collection, and clean architecture boundaries.

## When to Activate

- Writing Jetpack Compose `@Composable` screens, `ViewModel`s, Hilt modules, Navigation Compose graphs, or Android manifest/Gradle configurations.
- Fixing recomposition storms, configuration-change state loss, or lifecycle/permission bugs.

## Core Invariants

1. **Unidirectional Data Flow & State Hoisting**
   - Keep `@Composable` screens stateless where possible: pass immutable `UiState` down and event lambdas (`onEvent` / `onSubmit`) up; keep `ViewModel` references out of reusable leaf composables.
   - Collect flows in Compose exclusively with `collectAsStateWithLifecycle()` (`androidx.lifecycle.compose`)—never raw `collectAsState()`, which keeps upstream flows active while backgrounded.
   - Mark `UiState` classes `@Immutable` or use standard Kotlin immutable primitives/collections (`kotlinx.collections.immutable` when needed) so Compose can skip recomposition.
2. **Composable & Side-Effect Discipline**
   - Always accept `modifier: Modifier = Modifier` as the first optional parameter on reusable composables and apply it only to the root layout element.
   - Never execute network calls, navigation, or `SnackbarHostState.showSnackbar` directly in composable body scope; use `LaunchedEffect(key)` for one-off effects and `rememberCoroutineScope()` strictly for user-triggered callbacks.
   - Use `LazyColumn` / `LazyRow` with stable `key = { it.id }` and `contentType` for heterogeneous feeds.
3. **Architecture, Storage & Lifecycle**
   - Persist UI-surviving state across process death with `SavedStateHandle` (not just `rememberSaveable` for complex flows), user preferences with Proto/Preferences `DataStore` (never blocking `SharedPreferences.commit()` on Main), and structured local data with `Room`.
   - Inject dependencies via Hilt (`@HiltViewModel`, constructor injection) and never store `Activity`/`View` `Context` inside `ViewModel` or singletons.
   - Use Android 13+ / 14+ granular runtime permissions and Edge-to-Edge (`enableEdgeToEdge()` + `WindowInsets` / `Scaffold` `innerPadding`).

## Anti-Patterns to Avoid

- **Passing unstable `List` or `ViewModel` deep into list row composables**: Triggers full list recomposition on unrelated state changes.
- **Unscoped `GlobalScope` or `viewModelScope` ignoring `Dispatchers.IO` for disk/blocking work**: Causes ANRs (`StrictMode` violations).

## Verification Checklist

```bash
./gradlew assembleDebug
./gradlew testDebugUnitTest
./gradlew lintDebug
```
