# 004 — A shorter screen crossfade that does not double-expose

- **Status**: DONE
- **Commit**: f8bab32
- **Severity**: MEDIUM
- **Category**: Easing & duration (2), Accessibility (6)
- **Estimated scope**: 1 file, ~12 lines (`index.html`, inline `<style>`)

## Problem

The three app screens sit in one grid cell and crossfade over 480ms in both directions, while
the outgoing screen is still painted:

```css
/* index.html:989-994 — current */
.hero-stage .lf-page { opacity: 1; visibility: visible; transform: none; transition: opacity 480ms var(--ease), transform 480ms var(--ease), visibility 0s; }
.hero-stage .lf-page[aria-hidden="true"] { opacity: 0; visibility: hidden; transform: translateY(14px) scale(.994); transition: opacity 480ms var(--ease), transform 480ms var(--ease), visibility 0s 480ms; }
@media (prefers-reduced-motion: reduce) {
  .hero-stage .lf-page { transition: none; }
}
html[data-motion="off"] .hero-stage .lf-page { transition: none; }
```

Three problems:

1. 480ms is outside the UI budget (under 300ms) for a control that is used on every wheel step
   through the pinned section.
2. Both screens are at partial opacity for ~240ms — two dense interfaces overlapping — which
   the audit calls a visible double-exposure.
3. The code moves (`translateY(14px) scale(.994)`) while its own comment at `index.html:987-988`
   says "it fades, nothing moves".

Under reduce the fade is already forced to `.001ms` by the shared
`public/assets/system.css:1311-1312` kill switch, so the swap is instant there by design; do not
fight it.

## Target

A short fade-through: the outgoing screen clears in 140ms, the incoming one fades in over
220ms after a 60ms gap, and nothing moves. Under reduce the swap stays instant, as the shared
kill switch already dictates.

```css
/* index.html — target */
.hero-stage .lf-page {
  opacity: 1;
  visibility: visible;
  transition: opacity 220ms var(--m-ease-enter) 60ms, visibility 0s;
}
.hero-stage .lf-page[aria-hidden="true"] {
  opacity: 0;
  visibility: hidden;
  transition: opacity 140ms linear, visibility 0s 140ms;
}
@media (prefers-reduced-motion: reduce) {
  .hero-stage .lf-page,
  .hero-stage .lf-page[aria-hidden="true"] { transition: none; }
}
html[data-motion="off"] .hero-stage .lf-page,
html[data-motion="off"] .hero-stage .lf-page[aria-hidden="true"] { transition: none; }
```

## Repo conventions to follow

- `--m-ease-enter: cubic-bezier(.22, 1, .36, 1)` and `--m-panel: 200ms` /
  `--m-close: 120ms` live in `public/assets/motion/motion.css:17-31`; the page's inline CSS
  already reads `--ease` and `--dur`, so the shared tokens are available.
- Reduced motion keeps opacity feedback and drops movement
  (`public/assets/motion/motion.css:300-321`).

## Steps

1. Replace `index.html:989-990` with the two target rules (no `transform` property at all).
2. Replace the reduced-motion block at `991-993` with the two-branch version above.
3. Extend the `html[data-motion="off"]` rule at `994` to cover both states.
4. Leave the markup, `aria-hidden` toggling and `selectHeroTab` untouched.

## Boundaries

- Do NOT add movement back (no `translateY`, no `scale`).
- Do NOT change the grid stacking (`grid-area: 1 / 1`, `index.html:960`).
- Do NOT make the switch instant under reduce; opacity stays.

## Verification

- **Mechanical**: `npm run build` completes.
- **Feel check**: slow the Animations panel to 10% and switch Dashboard → Collection:
  - The old screen is gone before the new one is half in; no moment shows both at once.
  - Nothing moves; only opacity changes.
  - Total settle is under ~350ms at 100% speed.
  - With `prefers-reduced-motion: reduce`: the switch is instant, matching every other
    transition on the page (the system.css kill switch).
- **Done when**: no frame shows two screens above ~35% opacity, and the swap reads as one
  surface changing rather than two slides overlapping.
