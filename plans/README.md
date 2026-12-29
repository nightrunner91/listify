# Animation plans — Listify landing page

Audit of `index.html` (landing) at commit `f8bab32`, executed in two batches:

- Batch 1 (`05849a7`): 001–007, the tab state, the scroll loop, the reduced-motion nav, the
  screen crossfade, the tab pill, the card spotlight and the still-picture caret.
- Batch 2: 008–012, the bar's tuck timing, the deleted dot entrance, the terminal's frame loop,
  the token alignment and the decorative pills. 009 and 012 were reverted afterwards at the
  author's request; the code is back to the dot stagger and the pill hover.

| # | Title | Severity | Status |
|---|---|---|---|
| 001 | [One writer for the showcase tab state](001-tab-state-single-writer.md) | HIGH | DONE |
| 002 | [Keep the navigation visible under reduced motion](002-reduced-motion-keeps-the-nav.md) | HIGH | DONE |
| 003 | [Batch every scroll effect into one frame](003-one-scroll-frame.md) | HIGH | DONE |
| 004 | [A shorter screen crossfade that does not double-expose](004-screen-crossfade-without-double-exposure.md) | MEDIUM | DONE |
| 005 | [The tab pill travels by transform, not by width](005-tab-thumb-travels-by-transform.md) | MEDIUM | DONE |
| 006 | [Move the card spotlight to one frame, and let reduced motion have none](006-pointer-spotlight-on-a-frame.md) | MEDIUM | DONE |
| 007 | [Stop the caret in a still picture](007-stop-the-static-caret.md) | MEDIUM | DONE |
| 008 | [Tuck the bar on token time, without re-blurring a hidden layer](008-nav-tuck-on-token-time.md) | MEDIUM | DONE |
| 009 | [Delete the seven-dot entrance nobody can see](009-delete-the-cat-pop.md) | MEDIUM | REVERTED |
| 010 | [Type the terminal on animation frames, not on a 16ms timer](010-terminal-typing-on-frames.md) | LOW | DONE |
| 011 | [Align the page's hand-typed motion to the shared tokens](011-align-the-page-to-the-motion-tokens.md) | LOW | DONE |
| 012 | [Stop the decorative pills from answering the pointer](012-cat-pills-are-not-controls.md) | LOW | REVERTED |

## Release readiness roadmap

[018](018-release-audit-roadmap.md) — тикеты по итогам аудита перед публикацией: rate limit,
сессии, refresh-токены, локализация ошибок, CSP, индексируемые публичные страницы, аватары,
вес кабинета и уборка репозитория. Статус: **TODO**.

## Landing modernization roadmap

Not part of the animation audit above. [013](013-landing-modernization.md) covers the work needed
before the next three features: splitting `index.html`, the token layer and dark theme, the Vue +
SSG port, eight prerendered locales, and the section recipe. Status: **IN PROGRESS** (phases 0-3
done: visual baseline, stylesheet/module split, token layer and dark theme, Vue + SSG).

## Recommended order

1. **002**, **007**, **009**, **012** — one rule or one deletion each, no interaction.
2. **004**, **008**, **011** — CSS timing and blur, independent of the script.
3. **005** — CSS + `placeHeroThumb`; do it before 001/003.
4. **003** — restructures the scroll listeners and the hero's scroll entry.
5. **001** — depends on 003's frame queues and 005's final `placeHeroThumb`.
6. **006**, **010** — independent; the spotlight coalescing and the terminal's frame loop.

## Dependencies

- 001 → 003 (uses the frame queues), 005 (calls the final `placeHeroThumb`).
- 011 reads `--m-*` tokens from `public/assets/motion/motion.css`; it assumes 008 and 005 have
  already replaced the literal nav and pill values.
- 004, 006, 007, 009, 010, 012 touch disjoint lines.

## Verification for the whole set

`npm run build`, then `npm run dev` and walk the page at 375px, 768px and 1440px: the showcase
tabs hold their pick, the nav is present under reduced motion, the screen swap is one surface
changing, the thumb lands flush, the cards' edge light is smooth, no caret blinks in a still
picture, the terminal types on frames, the eyebrow has no second entrance, and the DevTools
Performance trace over the pinned section shows no forced reflow more than once per frame.

Verified headless on the dev server: pressed-tab sequence `["List"]` with no flash, thumb
`dx/dw = 0`, mobile pick survives a 500px scroll, reduced-motion nav `opacity 1` when tucked,
footer radius `0.04px` at the document end, nav `0.2s` in / `0.12s` out with the blur dropped
while tucked, FAQ row and number both `0.15s`, card light `0.12s` out / `0.15s` in, no
`.cat-pill:hover` rule, and the terminal's 11 lines typed with the caret removed at the end.
