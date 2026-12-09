# 006 — Move the card spotlight to one frame, and let reduced motion have none

- **Status**: DONE
- **Commit**: f8bab32
- **Severity**: MEDIUM
- **Category**: Performance (5), Accessibility (6)
- **Estimated scope**: 1 file, ~20 lines (`index.html`, inline module + one CSS rule)

## Problem

A `pointermove` listener on `document` reads a rect and writes two inherited custom properties
for every pointer event, with no frame coalescing. Those properties feed a masked, two-layer
radial gradient on the card's `::after`, so each move repaints a masked gradient across the
whole card and invalidates the style of the card's subtree (the app-fragment illustration).

```js
/* index.html:2193-2202 — current */
if (matchMedia('(hover: hover) and (pointer: fine)').matches) {
  document.addEventListener('pointermove', event => {
    const target = event.target instanceof Element ? event.target.closest('.card--open') : null;
    if (!target) return;
    const rect = target.getBoundingClientRect();
    target.style.setProperty('--mcard-x', `${event.clientX - rect.left}px`);
    target.style.setProperty('--mcard-y', `${event.clientY - rect.top}px`);
  }, { passive: true });
}
```

```css
/* index.html:1277-1278 — current */
  opacity: 0;
  transition: opacity 220ms var(--ease);
```

The effect's only off-switch is `html[data-motion="off"]` (`index.html:1284`); under
`prefers-reduced-motion: reduce` the light still chases the pointer.

## Target

At most one read and one write per frame, and no spotlight at all under reduce.

```js
/* target */
(() => {
  if (!matchMedia('(hover: hover) and (pointer: fine)').matches) return;
  const still = matchMedia('(prefers-reduced-motion: reduce)');
  let card = null, px = 0, py = 0, queued = false;
  const apply = () => {
    queued = false;
    if (!card) return;
    const rect = card.getBoundingClientRect();
    card.style.setProperty('--mcard-x', `${px - rect.left}px`);
    card.style.setProperty('--mcard-y', `${py - rect.top}px`);
  };
  document.addEventListener('pointermove', event => {
    if (still.matches || document.documentElement.dataset.motion === 'off') return;
    const target = event.target instanceof Element ? event.target.closest('.card--open') : null;
    if (!target) return;
    card = target; px = event.clientX; py = event.clientY;
    if (queued) return;
    queued = true;
    requestAnimationFrame(apply);
  }, { passive: true });
})();
```

```css
/* target, next to index.html:1284 */
@media (prefers-reduced-motion: reduce) { .card--open::after { display: none; } }
```

## Repo conventions to follow

- The page's scroll work is batched the same way in plan 003; `public/assets/layout/layout.js`
  already uses `requestAnimationFrame` for pointer-driven work.
- Reduced motion is honoured in the page by removing the effect, not by slowing it
  (`public/assets/motion/motion.css:300-321`).

## Steps

1. Replace the spotlight block at `index.html:2193-2202` with the target IIFE.
2. Add the reduced-motion rule beside `html[data-motion="off"] .card--open::after { display: none; }`
   at `index.html:1284`.

## Boundaries

- Do NOT change the gradient's colours, size or mask (`index.html:1264-1276`).
- Do NOT remove the effect for fine pointers without a reduced-motion preference.
- Do NOT add a second listener for `pointerleave`; the existing 220ms opacity fade already
  covers the exit.
- Do NOT change the card markup or the `.m-nolift` rule.

## Verification

- **Mechanical**: `npm run build` completes.
- **Feel check** (`npm run dev`, desktop):
  - Sweep the pointer across a feature card: the edge light follows smoothly, with no stutter
    or lag, and stops at the card's edge.
  - Move the pointer fast across the six cards and watch DevTools Performance: at most one style
    recalculation and one paint per frame while over a card.
  - With `prefers-reduced-motion: reduce`: no spotlight appears on hover; the card's own hover
    state still reads.
  - With `html` set to `data-motion="off"`: same, no spotlight.
- **Done when**: pointer movement over a card produces no more than one rect read per frame.
