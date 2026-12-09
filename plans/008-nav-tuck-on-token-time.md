# 008 — Tuck the bar on token time, without re-blurring a hidden layer

- **Status**: DONE
- **Commit**: 05849a7
- **Severity**: MEDIUM
- **Category**: Performance (5), Cohesion (7)
- **Estimated scope**: 1 file, ~8 lines (`index.html`, inline `<style>`)

## Problem

The fixed bar animates `transform` for 320ms and `opacity` for 220ms — two untokenized
durations that disagree with each other and sit outside the scale (`--m-panel` 200ms,
`--m-slide` 240ms, `--m-close` 120ms). It also carries `backdrop-filter: blur(18px)`, which
cannot reuse a cached backdrop while the layer moves: the 18px blur is re-rasterised across the
bar's full width on every frame of every tuck and un-tuck, even when the bar is already
off-screen at the end of the hide.

```css
/* index.html:1169 — current */
  transition: transform 320ms var(--ease), opacity 220ms var(--ease);
```

```css
/* index.html:1176-1177, 1182 — current */
  -webkit-backdrop-filter: blur(18px) saturate(1.06);
  backdrop-filter: blur(18px) saturate(1.06);
...
.nav.is-tucked { transform: translateY(calc(-100% - 16px)); }
```

## Target

Leaving is quick, returning is a touch slower, both on the shared tokens; the blur is dropped
while the bar is off-screen.

```css
/* target */
.nav {
  /* ... */
  transition: transform var(--m-panel) var(--m-ease-enter), opacity var(--m-panel) var(--m-ease-enter);
}
.nav.is-tucked {
  transform: translateY(calc(-100% - 16px));
  transition: transform var(--m-close) var(--m-ease), opacity var(--m-close) var(--m-ease);
  -webkit-backdrop-filter: none;
  backdrop-filter: none;
}
```

## Repo conventions to follow

- `public/assets/motion/motion.css:18-27` defines the scale and the asymmetric hover rule:
  out runs 120ms against 150ms in. The nav follows the same shape with `--m-close` /
  `--m-panel`.
- `--m-ease-enter` (`cubic-bezier(.22, 1, .36, 1)`) is the page's settle curve; `--m-ease`
  (`--ease`) is the state-change curve.

## Steps

1. Replace the transition at `index.html:1169` with the `--m-panel` / `--m-ease-enter` pair.
2. Extend `.nav.is-tucked` at `index.html:1182` with the `--m-close` transition and
   `backdrop-filter: none` (both prefixed and unprefixed).
3. Extend the reduced-motion rule (`index.html:1188-1190`) to `.nav, .nav.is-tucked`, so the
   tucked state's new transition does not follow the class under reduce.

## Boundaries

- Do NOT remove the glass look while the bar is visible; the blur returns with the base state.
- Do NOT touch the mobile rule at `index.html:1213`, which already drops the blur.
- Do NOT change the tuck distance or the scroll logic.

## Verification

- **Mechanical**: `npm run build` completes.
- **Feel check**:
  - Scroll down past 96px: the bar is gone in ~120ms; scroll up: it returns in ~200ms, slightly
    softer than it left.
  - Watch a 3× CPU-throttled Performance trace across ten direction changes: the bar's composite
    layer moves without a rasterisation spike per frame; the blur is only rastered while visible.
  - The glass background still reads behind the bar at rest on the dot ground.
- **Done when**: both durations come from the shared scale and no blur is rastered while tucked.
