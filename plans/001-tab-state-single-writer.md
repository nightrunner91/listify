# 001 — One writer for the showcase tab state

- **Status**: DONE
- **Commit**: f8bab32
- **Severity**: HIGH
- **Category**: Interruptibility (4)
- **Estimated scope**: 1 file, ~30 lines changed (`index.html`, inline module)

## Problem

`heroFollowScroll` is bound to scroll unconditionally, and `heroProgress()` returns `0`
whenever `heroRange()` is `0` — which is the case on every viewport ≤ 1023px, under
`prefers-reduced-motion: reduce`, and with `html[data-motion="off"]`, because the pin is not
active there (`index.html:2049-2056`). The tab a reader picks is therefore overwritten by the
next scroll event on phones and under reduced motion: pick "Collection", scroll, and the screen
snaps back to Dashboard.

While the pin is active, a tab click first selects the pressed tab and then smooth-scrolls to
its stop (`index.html:2072-2082`). Every intermediate scroll event re-derives the tab from the
travel, so pressing "List" from Dashboard flashes Collection (screen and thumb) before landing.

Current code (`index.html:2053-2070`, listener at `2094`):

```js
function heroRange() {
  if (!heroPinActive()) return 0;
  return Math.max(0, heroSection.offsetHeight - innerHeight);
}
function heroProgress() {
  const range = heroRange();
  if (!range) return 0;
  const top = heroSection.getBoundingClientRect().top;
  return Math.min(1, Math.max(0, -top / range));
}
function heroTabForProgress(p) {
  return p < 1 / 3 ? 0 : p < 2 / 3 ? 1 : 2;
}

function heroFollowScroll() {
  const next = heroTabForProgress(heroProgress());
  if (next !== heroIndex) selectHeroTab(next);
}
```

```js
  addEventListener('scroll', heroFollowScroll, { passive: true });
```

The click handler (`index.html:2072-2082`):

```js
heroTabs.forEach((tab, i) => tab.addEventListener('click', () => {
  if (i === heroIndex) return;
  selectHeroTab(i);
  const range = heroRange();
  if (!range) return;
  /* the wheel owns the pinned hero: a click parks the page at that step instead of flying past it */
  const stops = [0, 0.5, 0.9];
  const top = heroSection.getBoundingClientRect().top + scrollY + range * stops[i];
  if (window.__lenis) window.__lenis.scrollTo(top, { immediate: heroStill.matches });
  else scrollTo({ top, behavior: heroStill.matches ? 'auto' : 'smooth' });
}));
```

## Target

The scroll may derive the tab **only** while the pin is active **and** no click-parked scroll is
in flight. A click owns the state until its travel reaches the stop (or the reader interrupts it).

```js
let heroNext = 0;
let heroPark = 0;          // the stop a click is travelling to; 0 when none
let heroParkUntil = 0;

/* the pin derives the tab from the travel; a click parks it, and the travel must not talk over it */
function heroRead() {
  if (!heroPinActive()) { heroNext = heroIndex; return; }
  if (heroPark) {
    if (Math.abs(scrollY - heroPark) <= 2 || performance.now() > heroParkUntil) heroPark = 0;
    else { heroNext = heroIndex; return; }
  }
  heroNext = heroTabForProgress(heroProgress());
}
function heroWrite() {
  if (heroNext !== heroIndex) selectHeroTab(heroNext);
}
```

In the click handler, before the scroll call:

```js
  heroPark = top;
  heroParkUntil = performance.now() + 1600;
```

And one listener that yields the park back to the reader on real input:

```js
['wheel', 'touchstart', 'keydown'].forEach(type =>
  addEventListener(type, () => { heroPark = 0; }, { passive: true }));
```

The handler is registered as `frameReads.push(heroRead)` / `frameWrites.push(heroWrite)` when
plan 003 is applied; applied alone, register `heroRead` on `scroll` and call `heroWrite()`
right after it.

## Repo conventions to follow

- The pin is already gated in one place, `index.html:2049` (`heroPinActive()`), and the same
  gate must decide whether a click's smooth scroll is even attempted.
- `selectHeroTab` (`index.html:2036-2046`) remains the only function that writes
  `aria-pressed`, `aria-hidden` and the sidebar state. Do not add a second writer.
- Lenis is taken from `window.__lenis` (`src/landing/lenis.js`); keep the native `scrollTo`
  fallback for the case where the module has not loaded.

## Steps

1. Replace `heroFollowScroll` (`index.html:2067-2070`) with `heroRead` / `heroWrite` and the
   three `heroNext`/`heroPark` declarations above.
2. Delete the `addEventListener('scroll', heroFollowScroll, …)` line (`2094`); with plan 003
   absent, register `heroRead` instead and call `heroWrite()` after it.
3. In the click handler, set `heroPark` and `heroParkUntil` immediately before the
   `window.__lenis.scrollTo` / `scrollTo` call, and leave the early `if (i === heroIndex) return;`
   in place.
4. Add the wheel/touch/key listener once, at module scope.
5. Ensure `settle()` (`index.html:2087-2090`) no longer calls `heroFollowScroll`, so a resize
   while not pinned does not reset the chosen tab.

## Boundaries

- Do NOT change the tab markup, `aria-pressed`/`aria-hidden` semantics, the stops array, or
  `selectHeroTab`'s body.
- Do NOT touch the pinned section's height (`--hero-step`).
- Do NOT add a scroll library or a dependency; Lenis is already there.
- If the line numbers have drifted from f8bab32, match on the code, not the numbers.

## Verification

- **Mechanical**: `npm run build` completes with no error.
- **Feel check** (`npm run dev`, 375px wide and 1280px wide):
  - Phone: tap "Collection", scroll the page 200px. The tab and the screen stay on Collection.
  - Phone: tap "List", scroll up and down. It stays on List.
  - Desktop: from the top, press "List". The screen goes straight to List; the thumb travels
    once, no flash of Collection in between.
  - Desktop: press "Collection", then interrupt the travel with the wheel mid-flight. The tab
    follows the wheel from where it stopped, never snapping back.
  - With DevTools Rendering → `prefers-reduced-motion: reduce`: click through all three tabs,
    then scroll. The pick holds.
- **Done when**: the only writer of the pressed tab during a click is the click itself, and a
  non-pinned scroll never changes the selection.
