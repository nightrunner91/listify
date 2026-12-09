# Animation plans — Listify landing page

Audit of `index.html` (landing) at commit `f8bab32`. Seven findings selected and applied (working tree; `f8bab32` is the restore point):
1, 2, 3, 4, 5, 6 and 8 from the audit table. Deferred: nav backdrop-blur timing (7), the
`.cat-pill` hover on a non-interactive span (12), the token consolidation sweep (11) and the
terminal's 16ms typing timer (10) — each is smaller than the ones below and can ride along later.

| # | Title | Severity | Status |
|---|---|---|---|
| 001 | [One writer for the showcase tab state](001-tab-state-single-writer.md) | HIGH | DONE |
| 002 | [Keep the navigation visible under reduced motion](002-reduced-motion-keeps-the-nav.md) | HIGH | DONE |
| 003 | [Batch every scroll effect into one frame](003-one-scroll-frame.md) | HIGH | DONE |
| 004 | [A shorter screen crossfade that does not double-expose](004-screen-crossfade-without-double-exposure.md) | MEDIUM | DONE |
| 005 | [The tab pill travels by transform, not by width](005-tab-thumb-travels-by-transform.md) | MEDIUM | DONE |
| 006 | [Move the card spotlight to one frame, and let reduced motion have none](006-pointer-spotlight-on-a-frame.md) | MEDIUM | DONE |
| 007 | [Stop the caret in a still picture](007-stop-the-static-caret.md) | MEDIUM | DONE |

## Recommended order

1. **002** and **007** — one rule each, no interaction with anything else.
2. **004** — CSS only, independent of the tab logic.
3. **005** — CSS + `placeHeroThumb`; do it before 001/003 so the function is final.
4. **003** — restructures the scroll listeners and the hero's scroll entry.
5. **001** — depends on 003's `frameReads`/`frameWrites` and on 005's final `placeHeroThumb`.
6. **006** — independent; any time after 002.

## Dependencies

- 001 → 003 (uses the frame queues), 005 (calls the final `placeHeroThumb`).
- 003 and 001 both edit the hero block in the inline module; apply 003 first.
- 004, 006, 007 touch disjoint lines.

## Verification for the whole set

`npm run build`, then `npm run dev` and walk the page at 375px, 768px and 1440px: the showcase
tabs hold their pick, the nav is present under reduced motion, the screen swap is one surface
changing, the thumb lands flush, the cards' edge light is smooth, no caret blinks in a still
picture, and the DevTools Performance trace over the pinned section shows no forced reflow more
than once per frame.
