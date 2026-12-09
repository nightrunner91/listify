# 007 — Stop the caret in a still picture

- **Status**: DONE
- **Commit**: f8bab32
- **Severity**: MEDIUM
- **Category**: Accessibility (6), Purpose & frequency (1)
- **Estimated scope**: 1 file, 1 line (`index.html`, inline `<style>`)

## Problem

The "Find the title in 4 catalogs" card draws a focused input with a caret that blinks forever.
The card is a static illustration (`role="img"`, `aria-label`), not a live editor, so the caret
promises typing that never comes and keeps pulling the eye back to a picture while the reader
reads the headline beside it.

```css
/* index.html:392 — current */
.lf-caret { width: 1px; height: 14px; margin-left: 1px; background: #333; animation: lf-blink 1.1s steps(1) infinite; }
```

```html
<!-- index.html:1688 — current -->
<div class="lf-input is-focused">Severance<span class="lf-caret"></span></div>
```

It is also the one infinite animation on the page with no reduced-motion handling: the five
`prefers-reduced-motion` blocks (`index.html:583`, `991`, `1183`, `1338`, `1353` and
`public/assets/motion/motion.css:301-321`) do not cover it, and it is not inside `[data-m-loop]`,
so nothing pauses it.

## Target

The caret stands still. The illustration still reads as a focused field without an animation
that implies a live cursor.

```css
/* target */
.lf-caret { width: 1px; height: 14px; margin-left: 1px; background: #333; }
```

The `lf-blink` keyframes stay in the file: the source terminal's real caret
(`.lf-term__caret`, `index.html:1344-1352`) still uses them, and that one is tied to actual
typing and already stops under reduce.

## Repo conventions to follow

- The page's other illustration is still at rest: the app screens in the showcase have no
  looping decoration, and `motion.css` keeps loops for `[data-m-loop]` panels only
  (`public/assets/motion/motion.css:240-255`).
- Real typing feedback lives in `#source` and is gated at `index.html:2215-2216`.

## Steps

1. Delete the `animation` declaration from `.lf-caret` at `index.html:392`.
2. Leave the span in the markup and the `@keyframes lf-blink` block untouched.

## Boundaries

- Do NOT remove `.lf-caret` from the markup or restyle the input.
- Do NOT remove `@keyframes lf-blink`.
- Do NOT add a pause button; the element is decorative and now still.

## Verification

- **Mechanical**: `npm run build` completes.
- **Feel check** (`npm run dev`):
  - Scroll to Features. The caret in the TV-shows card does not blink; the card reads as a
    still frame.
  - Scroll to Source: the terminal still types and its caret still blinks while typing.
  - With `prefers-reduced-motion: reduce`: nothing on the page blinks except the terminal caret,
    which is already stopped there.
- **Done when**: no animation runs inside a `role="img"` illustration.
