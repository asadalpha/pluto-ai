---
name: tailwindcss
description: Tailwind CSS v4 architecture covering CSS-first @theme design tokens, @import "tailwindcss", zero-config Turbopack/PostCSS setup, custom utilities, and responsive dark/monochrome styling. Use when styling or migrating projects to Tailwind CSS v4.
license: MIT
metadata:
  author: pluto
  version: "1.0.0"
  category: frontend
---

# Tailwind CSS v4

Modern Tailwind CSS v4 (CSS-first) conventions—avoiding legacy v3 configuration drift while keeping utility composition clean and consistent.

## When to Activate

- Configuring Tailwind CSS v4 (`@import "tailwindcss"`), `@theme` tokens, fonts, or custom variants in `globals.css`.
- Refactoring cluttered utility classes or migrating v3 `tailwind.config.js` patterns to v4.

## Core Invariants

1. **CSS-First Configuration (No `tailwind.config.js` By Default)**
   - Import Tailwind with `@import "tailwindcss";` (not `@tailwind base; @tailwind components; @tailwind utilities;`).
   - Define design tokens in CSS via `@theme` or `@theme inline` so colors, fonts, spacing, and radii automatically generate utility classes:
     ```css
     @theme inline {
       --color-obsidian: #080808;
       --color-ink: #f5f5f5;
       --color-muted: #6e6e6e;
       --font-sans: var(--font-geist-sans);
       --font-mono: var(--font-geist-mono);
     }
     ```
2. **Custom Utilities & Variants**
   - Use `@utility <name> { ... }` for reusable utility classes that work with variants (`hover:`, `md:`), and `@custom-variant` when defining non-default state selectors.
   - Keep `@layer base` strictly for minimal element defaults (`body`, `::selection`, focus outlines); avoid fighting Tailwind specificity with `!important`.
3. **v4 Breaking Changes to Respect**
   - Use `bg-black/50` instead of removed `bg-opacity-50` utilities.
   - Ring default width changed to `1px` (`ring` vs `ring-3` in v4); border default color uses `currentColor` unless explicitly set (e.g., `border-white/10`).
   - Dynamic class string interpolation (`text-[${color}]` or `` `bg-${tier}-500` ``) fails static scanning—map variants to complete static class strings instead.
4. **Composition & Restraint**
   - Extract repeated UI patterns into React/framework components before reaching for `@apply`.
   - Use `focus-visible:` rather than `focus:` for keyboard ring styling so mouse clicks don't leave persistent rings.

## Anti-Patterns to Avoid

- **Creating `tailwind.config.js` or running `tailwindcss init` in a v4 project**: Unnecessary unless migrating legacy plugins explicitly via `@config`.
- **Mixing arbitrary pixel values everywhere**: Promote recurring surface, text, border, and spacing values into `@theme` CSS variables.

## Verification Checklist

```bash
pnpm lint
pnpm build
```
