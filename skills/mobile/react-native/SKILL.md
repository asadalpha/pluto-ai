---
name: react-native
description: React Native and Expo engineering covering New Architecture (Fabric/TurboModules), FlashList virtualization, Reanimated UI-thread animations, React Navigation/Expo Router, and native bridge hygiene. Use when building or debugging React Native apps.
license: MIT
metadata:
  author: pluto
  version: "1.0.0"
  category: mobile
---

# React Native

Mobile-first React Native & Expo rules targeting 60/120fps animations, lean JS-thread execution, and predictable native behavior across iOS and Android.

## When to Activate

- Building screens, lists, gestures, animations, or native integrations in React Native or Expo.
- Optimizing startup time, JS frame drops, memory usage, or platform-specific UI differences.

## Core Invariants

1. **Virtualization & List Rendering**
   - Never render long or dynamic datasets with `.map()` inside `ScrollView`. Use `FlashList` (with `estimatedItemSize`) or tuned `FlatList` with stable `keyExtractor` (never array index when items reorder).
   - Memoize row components (`React.memo`), avoid inline object/style/callback creation inside `renderItem`, and pre-size images explicitly (`width`, `height`, or `expo-image` caching).
2. **Keep Animations & Gestures Off the JS Thread**
   - Drive interactive gestures and 60/120fps transitions with `react-native-reanimated` (`useSharedValue`, `useAnimatedStyle`, worklets) + `react-native-gesture-handler`, not JS-driven `setState` on `onScroll` or legacy `Animated` without `useNativeDriver: true`.
3. **Platform, Safe Areas & Keyboard Discipline**
   - Wrap screen edges with `react-native-safe-area-context` (`useSafeAreaInsets` / `SafeAreaView` edges) instead of hardcoded top/bottom padding for notches and home indicators.
   - Handle form screens cleanly with `KeyboardAvoidingView` (platform-specific `behavior`: `"padding"` on iOS) or `react-native-keyboard-controller`.
   - Keep `StyleSheet.create(...)` outside component bodies (or consistent NativeWind utility tokens) so style objects are not reallocated every render.
4. **Storage, Networking & Secrets**
   - Store tokens and sensitive keys in `expo-secure-store` / Keychain / EncryptedSharedPreferences—never in unencrypted `AsyncStorage` or `MMKV` plaintext.
   - Never ship API secrets in `EXPO_PUBLIC_*` or JS bundles; anything in client env vars is publicly extractable from the IPA/APK.

## Anti-Patterns to Avoid

- **Heavy synchronous work on mount**: Defer non-critical analytics or large JSON parsing after first paint/navigation transition (`InteractionManager` or lazy screens).
- **Unbounded `console.log` in production**: Strip or gate verbose logging (`__DEV__`)—excessive console serialization degrades JS thread FPS.

## Verification Checklist

```bash
npx tsc --noEmit
npx expo-doctor
# Run Jest / RNTL tests if present:
pnpm test
```
