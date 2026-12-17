---
name: motion-canvas
description: High-performance HTML5 Canvas and WebGL point-cloud animation rules covering devicePixelRatio scaling, deterministic seeded noise, cursor parallax lerping, tab-visibility pausing, and prefers-reduced-motion accessibility. Use when building interactive generative visuals or particle heroes.
license: MIT
metadata:
  author: pluto
  version: "1.0.0"
  category: frontend
---

# Motion & Point-Cloud Canvas

60fps interactive 2D Canvas and WebGL/Three.js particle visuals that stay crisp on Retina screens, gentle on laptop GPUs, and respectful of user motion preferences.

## When to Activate

- Building interactive particle terrains, point-cloud silhouettes, generative shaders, or custom `<canvas>` backgrounds in React/Next.js.
- Fixing blurry Retina canvases, React StrictMode double-`requestAnimationFrame` leaks, or main-thread jank.

## Core Invariants

1. **Crisp DPR Scaling & Resize Discipline**
   - Size the backing buffer to `width * Math.min(window.devicePixelRatio, 2)` and scale the 2D context (or WebGL renderer `setPixelRatio(Math.min(dpr, 2))`)—capping DPR at `2` avoids 9x pixel fill cost on 3x mobile displays while staying razor sharp.
   - Listen to `ResizeObserver` on the canvas container cleanly and debounce or update projection matrices without reallocating particle buffers unnecessarily.
2. **Smooth Frame Loop & Lifecycle Cleanup**
   - Always store the `requestAnimationFrame` ID and call `cancelAnimationFrame(rafId)` (plus remove pointer/resize listeners and dispose Three.js geometries/materials/renderer if used) in the `useEffect` cleanup function—critical under React 19 StrictMode.
   - Compute `dt` clamped (`Math.min((now - prev) / 1000, 0.05)`) so switching browser tabs never causes a massive simulation jump.
   - Pause the animation loop when `document.hidden` is true or when the canvas scrolls completely out of the viewport (`IntersectionObserver`).
3. **Organic Motion & Cursor Parallax**
   - Use deterministic pseudo-random seeding (not unseeded `Math.random()` per render) so point-cloud silhouettes and terrains look cohesive and reproducible across reloads.
   - Smooth pointer parallax with frame-rate-independent exponential damping (`1 - Math.exp(-speed * dt)`) rather than raw `pointer.x * factor` snapping.
4. **Accessibility & Progressive Fallback**
   - Check `window.matchMedia("(prefers-reduced-motion: reduce)")`: render a static initial frame of the point cloud immediately without continuous oscillation or aggressive parallax when reduced motion is preferred.
   - Mark decorative hero canvases `aria-hidden="true"` and never block initial text paint or SSR HTML—load heavy WebGL/Three.js chunks lazily or render via lightweight 2D Canvas dot projection (`< 10KB`, zero bundle bloat).

## Anti-Patterns to Avoid

- **Allocating objects/arrays or calling `ctx.shadowBlur` per particle inside the 60fps loop**: Causes GC stutter and software rasterization spikes; pre-allocate typed arrays (`Float32Array`) and batch draws by opacity/size bucket when rendering thousands of points.
- **Blocking pointer clicks above content**: Keep background/ambient canvases `pointer-events-none` and listen to `window` pointer events only when subtle parallax is needed.

## Verification Checklist

- Confirm zero orphaned `requestAnimationFrame` loops on route navigation and React StrictMode double-mount.
- Test with `prefers-reduced-motion: reduce` enabled in browser DevTools.
- Verify hero interactive elements remain clickable and crisp on 1x and 2x DPI displays.
