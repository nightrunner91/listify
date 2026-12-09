# 002 — Keep the navigation visible under reduced motion

- **Status**: DONE
- **Commit**: f8bab32
- **Severity**: HIGH
- **Category**: Accessibility (6)
- **Estimated scope**: 1 file, 2 lines (`index.html`, inline `<style>`)

## Problem

The floating bar is `position: fixed` (`public/assets/system.css:639-640`). Under
`prefers-reduced-motion: reduce`, the page's own rule turns the tucked state into an invisible,
non-interactive bar in place:

```css
/* index.html:1183-1184 — current */
@media (prefers-reduced-motion: reduce) { .nav { transition: none; } }
@media (prefers-reduced-motion: reduce) { .nav.is-tucked { opacity: 0; transform: none; pointer-events: none; } }
```

The scroll script still adds `is-tucked` on any downward scroll (`index.html:2119`, `2129`), so a
reader who asked for less motion loses the only navigation — skip link, logo, "Sign in",
"Create an account" — and those links stay in the tab order while invisible and unclickable
(WCAG 2.4.7 focus visible, 2.4.3 focus order). Reduced motion means fewer and gentler
animations, not the removal of a surface.

## Target

Under reduced motion the bar never leaves: no transform, no fade, no dead zone. The tuck class
may still be applied; it has no visual effect.

```css
@media (prefers-reduced-motion: reduce) {
  .nav { transition: none; }
  .nav.is-tucked { transform: none; opacity: 1; pointer-events: auto; }
}
```

## Repo conventions to follow

- The page already keeps state and drops travel under reduce elsewhere: `.m-tab-ind` jumps
  instead of sliding, and the switch knob jumps (`public/assets/motion/motion.css:308-316`).
  This rule follows the same shape — keep the control, remove the move.
- The bar's own hide-on-scroll is a page decision (`index.html:2099-2135`), not part of the
  motion layer; it is gated at `2108` by a media query that includes `no-preference`, so the
  reduced-motion path is the untested one.

## Steps

1. Replace the two reduced-motion `.nav` rules at `index.html:1183-1184` with the single rule
   above.
2. Leave the scroll script untouched: the class may be toggled, the bar stays.

## Boundaries

- Do NOT remove the hide-on-scroll behaviour for users without a reduced-motion preference.
- Do NOT touch `system.css`; this is a page-level override.
- Do NOT hide the bar by other means (`visibility`, `display`, `aria-hidden`) under reduce.

## Verification

- **Mechanical**: `npm run build` completes.
- **Feel check** (`npm run dev`), with DevTools Rendering → `prefers-reduced-motion: reduce`:
  - Scroll down 400px, then up 400px: the bar stays in place, fully opaque, and every link is
    clickable.
  - Tab through the page from the top: the focus ring on "Sign in" is visible at any scroll
    position.
  - Switch the rendering emulation back to "no preference" and reload: the bar tucks on a
    downward scroll and returns on an upward one, as before.
- **Done when**: no scroll position leaves a focusable, invisible bar.
