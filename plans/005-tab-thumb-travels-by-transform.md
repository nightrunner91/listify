# 005 — The tab pill travels by transform, not by width

- **Status**: DONE
- **Commit**: f8bab32
- **Severity**: MEDIUM
- **Category**: Performance (5), Physicality (3), Cohesion (7)
- **Estimated scope**: 1 file, ~25 lines (`index.html`, CSS + inline module)

## Problem

The showcase's sliding pill animates `width` together with `transform` over 420ms, with a
hand-typed copy of `--m-ease-enter`. It is the page's most-repeated control motion, and the repo
already ships the correct technique in the motion layer.

```css
/* index.html:871-883 — current */
.hero-tabs__thumb {
  position: absolute;
  top: 4px;
  left: 0;
  z-index: 0;
  width: 0;
  height: calc(100% - 8px);
  border-radius: 999px;
  background: var(--p-surface);
  box-shadow: 0 1px 2px rgb(18 18 18 / .1), inset 0 0 0 1px color-mix(in oklab, var(--ink) 9%, transparent);
  transition: transform 420ms cubic-bezier(.22, 1, .36, 1), width 420ms cubic-bezier(.22, 1, .36, 1);
  pointer-events: none;
}
```

```js
/* index.html:2022-2034 — current */
function placeHeroThumb(animate = true) {
  const active = heroTabs.find(tab => tab.getAttribute('aria-pressed') === 'true');
  if (!heroThumb || !active || !heroTabsWrap) return;
  if (!animate) heroThumb.style.transition = 'none';
  const wrapRect = heroTabsWrap.getBoundingClientRect();
  const tabRect = active.getBoundingClientRect();
  heroThumb.style.width = `${tabRect.width}px`;
  heroThumb.style.transform = `translateX(${tabRect.left - wrapRect.left - heroTabsWrap.clientLeft}px)`;
  if (!animate) {
    heroThumb.getBoundingClientRect();
    heroThumb.style.transition = '';
  }
}
```

Animating width relayouts the tab strip every frame; because width and transform interpolate
independently, a retarget mid-flight leaves the pill wider or narrower than either tab. 420ms is
also outside the UI budget (under 300ms) and outside the repo's scale (max `--m-slide: 240ms`).

## Target

The pill takes its new size at once and travels by transform alone — the technique in
`public/assets/motion/motion.css:139-147` (`.m-tab-ind`), at the repo's own timing.

```css
/* target */
.hero-tabs__thumb {
  position: absolute;
  top: 4px;
  left: 0;
  z-index: 0;
  width: 0;
  height: calc(100% - 8px);
  border-radius: 999px;
  background: var(--p-surface);
  box-shadow: 0 1px 2px rgb(18 18 18 / .1), inset 0 0 0 1px color-mix(in oklab, var(--ink) 9%, transparent);
  transform-origin: 0 50%;
  transition: transform var(--m-slide) var(--m-ease-io);
  pointer-events: none;
}
```

```js
/* target */
let thumbX = 0;
let thumbW = 0;

function placeHeroThumb(animate = true) {
  const active = heroTabs.find(tab => tab.getAttribute('aria-pressed') === 'true');
  if (!heroThumb || !active || !heroTabsWrap) return;
  const wrapRect = heroTabsWrap.getBoundingClientRect();
  const tabRect = active.getBoundingClientRect();
  const to = { x: tabRect.left - wrapRect.left - heroTabsWrap.clientLeft, w: tabRect.width };
  if (!animate || !thumbW) {
    heroThumb.style.transition = 'none';
    heroThumb.style.width = `${to.w}px`;
    heroThumb.style.transform = `translateX(${to.x}px) scaleX(1)`;
    heroThumb.getBoundingClientRect();
    heroThumb.style.transition = '';
  } else {
    /* the size is set at once; the pill starts at the old size and place and settles to scale 1 */
    heroThumb.style.width = `${to.w}px`;
    heroThumb.style.transition = 'none';
    heroThumb.style.transform = `translateX(${thumbX}px) scaleX(${thumbW / to.w})`;
    heroThumb.getBoundingClientRect();
    heroThumb.style.transition = '';
    heroThumb.style.transform = `translateX(${to.x}px) scaleX(1)`;
  }
  thumbX = to.x;
  thumbW = to.w;
}
```

## Repo conventions to follow

- `public/assets/motion/motion.css:139-147`: "the pill takes its new size at once and travels by
  transform alone … so nothing is laid out again while it moves and its corners are true at
  rest." Imitate it, including `transform-origin: 0 0` on the left edge (here `0 50%`).
- Timing comes from the existing tokens: `--m-slide` (240ms) and `--m-ease-io`
  (`cubic-bezier(.65, 0, .35, 1)`), both defined in `public/assets/motion/motion.css:23-27`.
- `prefers-reduced-motion: reduce` already disables the transition at `index.html:884`; leave it.

## Steps

1. Replace the thumb rule at `index.html:871-883` with the target rule (add
   `transform-origin`, swap the transition).
2. Replace `placeHeroThumb` at `index.html:2022-2034` with the target function, adding the two
   module-level variables above it.
3. Leave `selectHeroTab`, `settle` and the resize/font handlers as they are — they all call
   `placeHeroThumb`.

## Boundaries

- Do NOT change the thumb's height, colour, shadow or `top`.
- Do NOT touch the tab buttons' colour transitions (`index.html:899`).
- Do NOT animate `left` instead of `width`; the size must be set, not animated.
- Do NOT change the markup.

## Verification

- **Mechanical**: `npm run build` completes.
- **Feel check**, Animations panel at 10%:
  - Switch Dashboard → List: the pill starts as wide as Dashboard at Dashboard's place and lands
    exactly under List, with true corners at rest.
  - Switch List → Dashboard → Collection fast: it retargets from its current place and size,
    never jumping or arriving too wide.
  - At 320px wide: the pill still sits exactly under the pressed tab after a resize and after
    the font loads.
  - With reduced motion: the pill jumps, no travel.
- **DevTools Performance**: switching tabs shows no layout entries after the first frame (the
  size is set once).
- **Done when**: the thumb has no `width` or `left` transition and lands flush under every tab.
