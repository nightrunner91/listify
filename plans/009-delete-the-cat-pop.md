# 009 — Delete the seven-dot entrance nobody can see

- **Status**: REVERTED (author request)
- **Commit**: 05849a7
- **Severity**: MEDIUM
- **Category**: Purpose & frequency (1), Cohesion (7), Physicality (3)
- **Estimated scope**: 1 file, 18 lines removed (`index.html`, inline `<style>`)

## Problem

The eyebrow's seven category dots run their own staggered keyframe entrance from first paint:

```css
/* index.html:1235-1248 — current */
@keyframes cat-pop {
  from { opacity: 0; transform: scale(.2); }
  to { opacity: 1; transform: scale(1); }
}
@media (prefers-reduced-motion: no-preference) {
  .cat-strip i { animation: cat-pop 300ms var(--ease) both; }
  .cat-strip i:nth-child(2) { animation-delay: 70ms; }
  ...
  .cat-strip i:nth-child(7) { animation-delay: 420ms; }
}
html[data-motion="off"] .cat-strip i { animation: none; }
```

The eyebrow is part of the hero's `[data-enter]` group (`index.html:1424`), and
`public/assets/motion/motion.css:269-271` holds that group at `opacity: 0` until the entrance
script adds `.is-entering` — which happens only after `document.fonts.ready`
(`public/assets/motion/motion.js:360-365`). Dots 1-5 therefore pop between 0 and 510ms while
invisible, and the rest fade in under the entrance's own 40ms-delayed opacity step. The 70ms
stagger can never be read as a sequence. It also starts from `scale(.2)`, which the audit treats
as the same error as `scale(0)`: nothing in the real world appears from nothing.

## Target

Delete both the keyframes and the stagger. The dots arrive with the eyebrow, inside the one
load entrance the page already has.

```css
/* target: no cat-pop rule, no .cat-strip i animation; the strip is still */
```

The `.cat-strip i` base rule (`index.html:1035`) stays untouched.

## Repo conventions to follow

- One entrance per container: the hero's `data-enter` sequence
  (`public/assets/motion/motion.js:331-389`) already fades the eyebrow with the words.
- Where a group entrance is wanted, the repo uses a 30-80ms stagger on the real element, not a
  second animation system on a hidden parent (`motion.js:377-381`).

## Steps

1. Delete the `@keyframes cat-pop` block and the whole `@media (prefers-reduced-motion: no-preference)`
   block with the delays (`index.html:1235-1247`).
2. Delete the `html[data-motion="off"] .cat-strip i { animation: none; }` rule (`1248`), now dead.
3. Leave the markup and the dot colours as they are.

## Boundaries

- Do NOT add a replacement entrance to the strip; the hero entrance covers it.
- Do NOT touch the category pills or the `.cat-strip` display rule.

## Verification

- **Mechanical**: `npm run build` completes.
- **Feel check**: hard-reload the page with cache disabled and watch the eyebrow at 10% playback:
  - The dots appear with the eyebrow, already at full size; no pop, no stagger racing the fade.
  - The headline still rises line by line and the lead/CTA still follow.
  - With `prefers-reduced-motion: reduce`: the same still eyebrow, no animation.
- **Done when**: no `cat-pop` keyframes remain and the dots have no animation.
