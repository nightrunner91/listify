# 003 — Batch every scroll effect into one frame

- **Status**: DONE
- **Commit**: f8bab48
- **Severity**: HIGH
- **Category**: Performance (5)
- **Estimated scope**: 1 file, ~80 lines restructured (`index.html`, inline module)

## Problem

Four independent `scroll` listeners each force layout on the event, on top of Lenis's own
`autoRaf` (`src/landing/lenis.js`). Scroll events fire far faster than frames, so the page
performs the same document layout several times per painted frame and writes styles between
reads:

- `index.html:2055`, `2060` — the hero reads `heroSection.offsetHeight` and
  `getBoundingClientRect()` on every event (`2094`), then writes the thumb's `width` on a step
  (`2028`), so the next event's read flushes that write.
- `index.html:2111` — the nav reads `showcase.getBoundingClientRect()` and writes
  `nav.classList` in the same handler (`2119`, `2129`).
- `index.html:2144-2146` — the footer reads root `scrollHeight` (a full-document layout) and
  writes `--foot-r` on every tick, unguarded, so it writes `48.00px` for most of the page.
- `index.html:2282-2285` — a fourth listener reads `term.getBoundingClientRect()` until the
  terminal types, and is never removed.

```js
/* index.html:2143-2150 — current */
const round = () => {
  const gap = Math.max(0, document.documentElement.scrollHeight - (scrollY + innerHeight));
  const r = Math.min(48, (gap / FLAT) * 48);
  footer.style.setProperty('--foot-r', `${r.toFixed(2)}px`);
};
addEventListener('scroll', round, { passive: true });
addEventListener('resize', round, { passive: true });
round();
```

## Target

One scheduler for the whole page: one `requestAnimationFrame` per scroll/resize burst, every
read before every write, and each effect skips its write when the value did not change.

```js
/* one frame for every scroll effect: all reads first, then all writes */
const frameReads = [];
const frameWrites = [];
let frameQueued = false;
const runFrame = () => {
  frameQueued = false;
  for (const read of frameReads) read();
  for (const write of frameWrites) write();
};
const requestFrame = () => {
  if (frameQueued) return;
  frameQueued = true;
  requestAnimationFrame(runFrame);
};
addEventListener('scroll', requestFrame, { passive: true });
addEventListener('resize', requestFrame, { passive: true });
```

Nav (replace the IIFE body at `index.html:2103-2135`; keep `TOP`, `pinned`, the comment and the
`if (!nav) return;`):

```js
  let last = scrollY;
  let tucked = nav.classList.contains('is-tucked');
  let tuckedNext = tucked;
  let inTabsNow = false;

  frameReads.push(() => {
    const y = Math.max(0, scrollY);
    inTabsNow = false;
    if (showcase && pinned.matches && document.documentElement.dataset.motion !== 'off') {
      const r = showcase.getBoundingClientRect();
      inTabsNow = r.top <= 0 && r.bottom >= innerHeight;
    }
    if (inTabsNow) { last = y; tuckedNext = true; return; }
    const dy = y - last;
    if (Math.abs(dy) < 4) { tuckedNext = tucked; return; }
    last = y;
    if (y <= TOP || nav.classList.contains('is-open')) { tuckedNext = false; return; }
    tuckedNext = dy > 0;
  });
  frameWrites.push(() => {
    if (tuckedNext === tucked) return;
    tucked = tuckedNext;
    nav.classList.toggle('is-tucked', tucked);
  });
  requestFrame();
```

Footer (replace `index.html:2139-2151`; keep `FLAT` and the comment):

```js
  let footR = 48;
  const writeFoot = () => footer.style.setProperty('--foot-r', `${footR.toFixed(2)}px`);
  frameReads.push(() => {
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const gap = Math.max(0, footer.getBoundingClientRect().bottom - innerHeight);
    footR = Math.min(48, (gap / FLAT) * 48);
  });
  frameWrites.push(() => {
    if (footer.dataset.footR === footR.toFixed(1)) return;
    footer.dataset.footR = footR.toFixed(1);
    writeFoot();
  });
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) {
    footR = 0;
    writeFoot();
  }
  requestFrame();
```

Terminal (`index.html:2282-2285`): delete the scroll listener and register the same check as a
read instead; after typing starts it returns before reading, so it costs nothing.

```js
  const checkTerm = () => {
    if (started) return;
    if (term.getBoundingClientRect().top < innerHeight * .92) { io.disconnect(); run(); }
  };
  frameReads.push(checkTerm);
```

The hero's scroll handler is replaced by plan 001's `frameReads`/`frameWrites` entries; if 001
is not applied, push `heroRead`/`heroWrite` here instead of binding `heroFollowScroll` at
`index.html:2094`.

Drop the per-listener `resize` bindings (`index.html:2091`, `2148`, `2149`); the shared
`resize` listener replaces them. Keep the hero's `settle()` for immediate thumb placement, but
it should end with `requestFrame()` rather than `heroFollowScroll()`.

## Repo conventions to follow

- `public/assets/layout/layout.js` already batches pointer work behind `requestAnimationFrame`;
  this is the same pattern applied to scroll, in the page's own module.
- Reads are cheap once batched; do not cache `scrollHeight` (faq open/close and image loads
  change it). Read the footer's rect instead, which does not need a full-document pass.

## Steps

1. Insert the scheduler block after the hero state declarations (`index.html:2020`).
2. Convert the nav IIFE to a read/write pair and call `requestFrame()` once.
3. Convert the footer IIFE to a read/write pair, with the unchanged-value guard and the
   reduced-motion branch that sets `0` once.
4. Replace the terminal's scroll listener with a `frameReads` entry.
5. Remove the three per-listener `resize` bindings that the scheduler now covers.
6. Apply plan 001's hero entries, or register `heroRead`/`heroWrite` here.

## Boundaries

- Do NOT change what any effect computes; only when and how often it runs.
- Do NOT add `will-change`, `contain`, or a new dependency.
- Do NOT batch the `pointermove` spotlight here; that is plan 006.
- Do NOT cache document height across frames.

## Verification

- **Mechanical**: `npm run build` completes.
- **Feel check**: with DevTools Performance, record 3 seconds of continuous scrolling over the
  pinned showcase and the footer at 6× CPU throttling:
  - No "Forced reflow" entries stacked more than once per frame; the frame chart stays green.
  - The footer's corner reaches 0 exactly at the document end and stays 0 while at the bottom.
  - The nav still hides on the first downward move past 96px and returns on the first upward
    move, and never appears while the showcase is pinned.
  - The terminal still starts typing on the first frame it is 92% up the screen.
- **Done when**: scrolling performs at most one layout per frame and no repeated identical
  writes.
