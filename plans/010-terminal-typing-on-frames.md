# 010 — Type the terminal on animation frames, not on a 16ms timer

- **Status**: DONE
- **Commit**: 05849a7
- **Severity**: LOW
- **Category**: Performance (5)
- **Estimated scope**: 1 file, ~14 lines (`index.html`, inline module)

## Problem

The quick-start terminal types by mutating a text node from `setInterval(..., 16)`. The timer is
not frame-aligned, so it can write twice between paints or miss a paint, and each write
relayouts the mono block on the same main thread as Lenis's `autoRaf` and the page's scroll
frame.

```js
/* index.html — current */
  const type = (spec, cps) => new Promise(resolve => {
    spec.p.style.visibility = '';
    spec.node.data = '';
    spec.p.append(caret);
    const started = performance.now();
    const text = spec.text;
    const timer = setInterval(() => {
      const shown = Math.min(text.length, Math.round((performance.now() - started) / 1000 * cps));
      spec.node.data = text.slice(0, shown);
      if (shown < text.length) return;
      clearInterval(timer);
      caret.remove();
      resolve();
    }, 16);
  });
```

## Target

The same reveal, driven by `requestAnimationFrame`, writing only when the visible prefix
changed.

```js
/* target */
  const type = (spec, cps) => new Promise(resolve => {
    spec.p.style.visibility = '';
    spec.node.data = '';
    spec.p.append(caret);
    const startedAt = performance.now();
    const text = spec.text;
    const step = now => {
      const shown = Math.min(text.length, Math.round((now - startedAt) / 1000 * cps));
      if (spec.node.data.length !== shown) spec.node.data = text.slice(0, shown);
      if (shown < text.length) { requestAnimationFrame(step); return; }
      caret.remove();
      resolve();
    };
    requestAnimationFrame(step);
  });
```

## Repo conventions to follow

- `public/assets/motion/motion.js:181-186` ticks numbers on `requestAnimationFrame` with the
  same shape (`performance.now()` start, `Math.min(1, …)` progress), so this matches the kit.
- The typing already starts from the shared scroll frame (plan 003) and is gated at
  `index.html:2215-2216`; do not move it back onto its own scroll listener.

## Steps

1. Replace the `type` helper in the terminal IIFE with the target body.
2. Leave the pacing (`cps` 160 / 210), the waits, the caret element and the `beforeprint`
   handler untouched.

## Boundaries

- Do NOT change the copy, the character rates or the reserved line heights.
- Do NOT add a dependency or a CSS animation for the text (the text node must stay one node).
- Do NOT touch the output-line reveal; that is a separate missed opportunity.

## Verification

- **Mechanical**: `npm run build` completes.
- **Feel check**: scroll to Source on a 4× CPU throttle:
  - The commands still type at the same speed and the caret stays with the last character.
  - No doubled characters, no skipped frames, no jitter in the line height.
  - The typing starts exactly when the terminal reaches 92% of the viewport, once.
  - `prefers-reduced-motion: reduce`: no typing, all lines stand.
- **Done when**: the typing loop schedules through `requestAnimationFrame` only.
