---
name: monochrome-editorial
description: "Stark monochrome editorial web UI guidelines covering #080808 obsidian surfaces, two-tone typographic hierarchy, hairline dividers, subtle SVG film-grain texture, and anti-clutter layout restraint. Use when designing or reviewing Pluto-style minimal interfaces."
license: MIT
metadata:
  author: pluto
  version: "1.0.0"
  category: frontend
---

# Monochrome Editorial UI

Stark, tactile monochrome editorial aesthetics built on typography, negative space, hairline precision, and deliberate restraint.

## When to Activate

- Designing landing pages, documentation hubs, indexes, modals, or readers following Pluto's monochrome editorial aesthetic.
- Auditing UI drafts for "AI slop" (unwanted SaaS cards, colorful badges, bloated navbars, or noisy gradients).

## Core Invariants

1. **Strict Monochrome Palette Tokens**
   - Canvas / Background: `#080808` (Obsidian) — avoid pure `#000000` flat voids where subtle depth matters.
   - Primary ink & directory links: `#F5F5F5`.
   - Secondary display / muted prose: `#6E6E6E` (paired with `#F5F5F5` emphasis words for two-tone editorial contrast).
   - Structural section headers: `#525252` (`11px`, uppercase, `letter-spacing: 0.08em`, monospace or tracked sans).
   - Primary CTA: solid `#FFFFFF` surface with `#080808` ink, sharp `0px–2px` border radius, crisp hover inversion/opacity shift.
   - Dividers & borders: `1px solid rgba(255, 255, 255, 0.08)` (`border-white/8` or `border-white/10`), never thick opaque boxes.
2. **Tactile Surface Without Visual Noise**
   - Add subtle depth using an inline SVG `<feTurbulence>` film-grain overlay fixed over the viewport at `opacity: 0.03–0.04` with `pointer-events: none`.
   - Zero neon accents, zero rainbow status pills, zero glassmorphism blur cards, zero unrequested drop shadows.
3. **Typography & Index Rhythm**
   - Use generous whitespace and strong typographic scale contrast: tight-tracked display headline (`letter-spacing: -0.03em`, `line-height: 1.05`) paired with compact, scannable `13px–14px` directory columns.
   - Maintain a clean **4-column index grid** on desktop (`grid-cols-1 sm:grid-cols-2 lg:grid-cols-4`) separated by a single hairline horizontal rule above the directory.
4. **Interaction Restraint**
   - Keep secondary actions (search `Cmd+K` / `/`, connect instructions, stack builder) tucked cleanly behind minimal modals/drawers or keyboard triggers instead of cluttering the hero viewport.
   - Ensure full keyboard navigability and visible `#F5F5F5` `focus-visible` outlines (`outline-offset: 2px`) on every link, button, and modal control.

## Anti-Patterns to Avoid

- **SaaS bento grids, gradient hero blobs, floating metric chips, or multi-row icon badges**: Completely breaks the monochrome editorial discipline.
- **Low-contrast unreadable body copy**: Keep readable long-form prose (`SKILL.md` reader content) at `#D4D4D4`–`#E5E5E5` (`>= 7:1` contrast against `#080808`), reserving `#6E6E6E` and `#525252` strictly for large display phrases and micro headers with WCAG-checked contrast.

## Verification Checklist

- Check contrast ratios on `#080808` for body copy, muted headings, and interactive links.
- Verify responsive collapse from 4 columns → 2 columns → 1 column without horizontal overflow (`375px` to `1440px`).
- Confirm keyboard Tab order and `Escape` closure on all modals/command palettes.
