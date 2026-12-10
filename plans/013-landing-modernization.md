# 013 — Modernize the landing for growth: structure, theme, i18n

- **Status**: IN PROGRESS — phases 0–2 done (baseline, CSS/JS split, tokens + dark theme); phase 3 next
- **Severity**: HIGH (blocks the next three features)
- **Category**: Architecture & delivery
- **Estimated scope**: `index.html` (2494 lines), new `src/landing/**`, `vite.config.js`, `src/i18n/locales/*.json`, `plans/`
- **Depends on**: nothing; **blocks**: new sections, dark theme, i18n

## Goal

Make the landing cheap to extend along the three axes already planned — more sections, a dark
theme, eight locales — without touching the design system, the motion contract or the static HTML
that search engines read.

## Non-goals

- No new design language, no component library, no Tailwind, no Nuxt/Astro rewrite.
- No change to `public/assets/**` tokens or to the cabinet's SCSS/naive-ui theme.
- No client-side router on the landing. Locale switching is a normal link between static pages.
- No visual redesign. Phases 1–2 must be pixel-identical in the light theme.

## Current state

| Fact | Value |
|---|---|
| `index.html` | 2494 lines, 156 KB |
| Inline CSS | 1403 lines in two `<style>` blocks (plus 15 tokens) |
| Inline module | 401 lines, nine independent effects sharing two globals (`frameReads`, `frameWrites`) |
| Markup | ~690 lines, of which 18 record rows, 14 category cards, 21 season/episode controls are hand-copied |
| Colour literals | 194 hex values outside the token blocks |
| Localisation | 0 of ~120 user-visible strings are in a locale file |
| Theme | light only; `--g-dots-dark` exists in `index.html:1008` and is never used |
| Build | Vite multi-page (`landing`, `cabinet`); `dist/index.html` is the source HTML with hashed module URLs |

The strings the page already fakes have real translations in `src/i18n/locales/*.json`:
`categories.*`, `store.labels.*`, `export.*`, `publicProfile.*`, `timeline.sentences.*`. The app
knows eight locales; the page advertises eight and renders one.

## Decisions

**D1. Content in HTML, decoration in JS.** Page copy (headings, leads, feature cards, FAQ, footer)
must exist in the built HTML. Mockup internals (record rows, counts, status labels) may be rendered
at runtime. This keeps SEO and no-JS reading intact while allowing the mock data to be generated.

**D2. Split before porting.** The inline CSS and JS leave `index.html` first, with zero behaviour
change. The port in phase 3 then moves templates only, and the shipped JS modules keep querying the
same ids and classes.

**D3. Vue + SSG at phase 3, not before.** Phases 1–2 are framework-agnostic. i18n is the point where
a framework earns its keep: eight prerendered routes, components for the repeated mock markup, and
`vue-i18n` already installed with translated catalogs. Writing a bespoke HTML-templating pipeline
instead would be throwaway work.

**D4. Global CSS, not scoped styles.** All landing CSS stays in plain global stylesheets. `scoped`
rewrites specificity (`.lf-app .lf-row` → `.lf-row[data-v-x]`) and would silently change the cascade
that took several motion plans to tune.

**D5. Per-locale routes, not a language toggle.** `/` is English and `x-default`; `/ru/`, `/ro/`,
`/uk/`, `/pl/`, `/fr/`, `/es/`, `/de/` are separate prerendered pages with their own `<html lang>`,
title, description, canonical and `hreflang` cluster. No `Accept-Language` redirect on first visit;
the switcher marks the browser's language instead.

**D6. One palette, two surfaces.** `--p-*` (page), `--lf-*` (the app drawn in the page),
`--stage-*`/`--ground-*` (lit grounds) are the only places a colour may be written. Category hues
stay constant across themes; only the surfaces around them change.

## Phases

### Phase 0 — Baseline

Done. One command after `npm run build`: `npm run visual:baseline` (screenshots) plus
`npm run visual:smoke` (behaviour) and `node scripts/visual/lighthouse.mjs`. Compare a later run
with `node scripts/visual/diff.mjs tests/visual/baseline <dir>`.

1. Screenshots: `tests/visual/baseline/<width>-<motion>.png` at 390, 768 and 1440, motion and
   reduced motion, 0 console errors. Page heights: 9577 / 9534 / 8757 px with motion and
   9577 / 9534 / 6675 px reduced (the hero does not pin). The capture is deterministic: two
   independent runs compare byte-identical.
2. Build: green. `dist/index.html` was the source HTML with hashed asset URLs and the inline
   styles in place (140.64 kB, gzip 27.16 kB) before phase 1 moved the CSS out.
3. Lighthouse 13 (Chromium from Playwright, mobile and desktop presets):

   | Run | Perf | A11y | BP | SEO | FCP | LCP | TBT | CLS |
   |---|---|---|---|---|---|---|---|---|
   | mobile | 90 | 100 | 100 | 100 | 1.7 s | 3.1 s | 200 ms | 0.009 |
   | desktop | 100 | 100 | 100 | 100 | 0.4 s | 0.7 s | 10 ms | 0.019 |

   The phase-6 budget (mobile perf ≥ 95, LCP < 2.0 s) is **not** met today; the LCP element is the
   hero headline. That is a phase-6 task, recorded here so the budget is not mistaken for a
   regression baseline.

**Done when** the baseline is reproducible with one command and the build is green. Both hold.

### Phase 1 — Split CSS and JS

Done. `index.html`: 2495 → 689 lines. The sheet and the module now live here:

```
index.html                          # structure only, 689 lines
src/landing/styles/landing.css      # @imports in cascade order, linked from index.html
src/landing/styles/01-tokens.css    # @font-face + --p-* / --ground-* / --g-*
src/landing/styles/02-app-mock.css  # the app in the page (incl. the :root --lf-* duplicate)
src/landing/styles/03-fragments.css # modal, share card, fragments, terminal, FAQ
src/landing/styles/04-responsive.css
src/landing/styles/05-atmosphere.css # paper, dot screen, stages
src/landing/styles/06-hero-stage.css # opening, pinned window, tabs, app scale
src/landing/styles/07-features.css   # the bento and its per-column grounds
src/landing/styles/08-bands.css      # privacy band, dark closing footer, buttons, closing type
src/landing/styles/09-nav-footer.css # the floating bar
src/landing/styles/10-revisions.css  # the later override layer: dots, card edge, statement, terminal
src/landing/js/scrollFrame.js       # exports onFrame(read, write) and requestFrame
src/landing/js/heroTabs.js
src/landing/js/navTuck.js
src/landing/js/footerRadius.js
src/landing/js/wordReveal.js
src/landing/js/cardSpotlight.js
src/landing/js/faqAccordion.js
src/landing/js/terminalTyping.js
src/landing/js/categoryTint.js
src/landing/js/scrollCue.js
src/landing/main.js                 # imports the modules in the current order
```

The earlier target had seven CSS files. The real sheet carried three regions that plan did not
name: the app-drawn fragments and FAQ (431–612), the responsive block (613–678) and the revisions
layer (1304–1435). They became files 03, 04 and 10 instead of being merged into a neighbour,
because the cascade is order-dependent: folding the responsive block into `03-fragments` or moving
the revisions layer earlier would change which rule wins at equal specificity.

Rules:

- `<link rel="stylesheet" href="/src/landing/styles/landing.css">` is a real link in the head, so
  Vite serves it as a stylesheet in dev (confirmed: `text/css`, no flash) and extracts it in build.
  The public `system.css` → `icon.css` links keep their order above it.
- **Deviation:** in build Vite moves the extracted link to the end of `<head>`, after the three
  bootstrap scripts, instead of leaving it in place. The order among stylesheets is unchanged
  (still after `icon.css`), the link is still parser-blocking before `<body>`, and the screenshot
  diff is empty. Left as is rather than adding an HTML plugin for a non-effect.
- `scrollFrame.js` owns the two queues and the single `requestAnimationFrame`; every effect
  registers a read and/or a write, in the same registration order `main.js` imports them. Plans
  003/001 are preserved verbatim.
- Three inline scripts stay inline, on purpose: the hash redirect, and the two enter/motion
  bootstraps.
- Nothing else in the markup moved. Attribute order, ids, classes and comments stay.

**Done when** the diff of `index.html` contains no visual change, CSS and JS are linted, and the
page builds to the same screenshot set. Verified:

- `node scripts/visual/diff.mjs tests/visual/baseline <after>`: all 6 screenshots identical.
- `npm run visual:smoke`: 12/12 on the built page and on the dev server.
- `npx eslint src/landing scripts/visual`: clean. Repo-wide `npm run lint` was already red before
  this work (40 errors in app code: unused vars and prop types in `src/features`, `src/router`,
  `src/stores`, untouched here) and its `--fix` rewrites those files, so the landing gate is the
  scoped run until phase 6 sets CI up properly.
- Build: `dist/index.html` 74.67 kB (gzip 11.21 kB), landing CSS extracted to
  `assets/index-<hash>.css` 47.8 kB, landing module `assets/landing-<hash>.js` 32.0 kB gzip 9.4 kB.

### Phase 2 — Tokens and dark theme

Done, with the two open questions answered: **the app mockups follow the theme**, and **the closing
band stays dark** in the dark theme (it drops one step below the page and takes a hairline, rather
than inverting to a light band).

1. Every colour now resolves through a token. `01-tokens.css` holds the light palette (the exact
   literals the page shipped with), the app palette, and two `html[data-theme="dark"]` blocks (page
   and app). The other nine stylesheets contain no hex, `rgb()` shadows or hex inside gradients: the
   page in `--p-*`, the app drawings in `--lf-*`, the grounds in `--stage-*`/`--bento-*`/`--band-*`,
   and the source terminal in `--term-*` (it keeps its dark surface in both themes).
2. The duplicate `--lf-*` block is gone. One definition, on `:root`, because the app is drawn in two
   shapes: the window (`.lf-app`) and the standalone fragments (modal, popover, share card), which
   are not inside a window and would have lost their palette if the block stayed on `.lf-app`. The
   dark block sits on `html`, on the same element, so it wins by specificity without touching the
   window. The mock keeps its 13px base; the palette grew from 13 to 62 `--lf-*` values.
3. Theme mechanism: one attribute on `<html>`, resolved before paint by an inline script placed
   after the stylesheet and before `backgrounds.js` (so the grain and the `--g-*` headroom are
   measured on the right palette). It also rewrites `<meta name="theme-color">` from the computed
   `--p-bg`, so the browser chrome follows the paper without a second copy of the colour.
   `localStorage.theme` is the key `src/stores/theme.store.js` writes, so the landing and the
   cabinet agree without a shared module; `src/landing/js/theme.js` owns the button and the
   `prefers-color-scheme` listener.
4. `color-scheme` is declared per theme; `backgrounds.js` re-detects the palette on every change
   (`window.tasteBackgrounds.detect()`), so its `data-mode`, `--g-k*` and grain follow the toggle.
5. Dark surfaces: the dot screen switches to `--g-dots-dark`; the hero air drops to 6–9% of the
   brand hue and its cool neighbour; `hero-stage__fade` already ended in `--p-bg` and now resolves
   dark; the frame grain swaps `multiply` for `soft-light` at a higher opacity; each stage takes
   its own dark `--stage-*-a/b/base`; the six bento grounds get dark pairs; the privacy band keeps
   its teal/blue washes at 10% and 7%.
6. The app mock follows the theme, in the app's own dark palette: naive-ui's `#101014` body,
   `#18181c` chrome, white alphas for type and lines, `#63e2b7` primary, `#d74562` badge — the
   values the cabinet actually renders, not a tint of the page. Category hues stay constant.
7. Toggle in the nav: a 36px round button, `#i-sun` in dark and `#i-moon` in light, cycling
   light → dark → system, with an `aria-label` that names the current mode and the next one, a
   visible focus ring and a dashed ring in system mode. The kit hides plain nav actions below
   1024px; the toggle is exempted so it stays in the bar on a phone.
8. Guard: `scripts/check-tokens.mjs` runs on `prebuild` and fails when a hex appears outside
   `01-tokens.css`, or when either theme block is missing. Comments are ignored. The markup's inline
   `--c:` category values and the inline UK flag are the documented exceptions: they are data and
   artwork, and the category values move to `src/landing/data/categories.js` in phase 3.

**Done when** both themes pass WCAG AA on body text and links, the toggle survives a reload, the
cabinet picks up the same choice, and the light theme is pixel-identical to the phase-1 baseline.

Verified:

- Light theme vs the phase-1 baseline: **the only differing pixels are the new 36px toggle** — 284 px
  inside its own box at each of the three widths, nothing else on the page moved.
  `tests/visual/baseline/` is now the phase-2 capture (6 light + 6 dark), which is the reference for
  phase 3; the phase-1 images were superseded once this delta was measured.
- Contrast, measured from the tokens in both themes: light — ink 17.2:1, muted 5.0:1, accent 5.1:1,
  action label 5.5:1, inverse muted 6.5:1; dark — ink 16.3:1, muted 7.4:1, accent 10.1:1, action
  label 9.1:1, inverse muted 7.2:1, mock soft 10.0:1, mock teal 11.8:1.
- `npm run visual:smoke`: 20/20, including the cycle, the stored key, the meta colour, the reload and
  the dark contrast. Build green through `check-tokens`.
- Known light-theme values that are below AA and unchanged from before: the mock's 11px meta text
  (`--lf-muted`, 3.2:1) and the difference-blended tab labels (3.2:1 as computed, 4.5:1+ as
  rendered over the pill). Both are pre-existing; fixing them is a design decision, not a token bug.

### Phase 3 — Vue + SSG (3–5 days)

1. Add `vite-ssg` (or a 60-line prerender script over `@vue/server-renderer` if the package lags the
   installed Vue). `index.html` becomes the shell; its `<div id="landing">` receives rendered markup
   at build. `dist/index.html` must keep containing the hero, features and FAQ text.
2. Components, one section per file, each keeping today's elements and classes:

   ```
   src/landing/components/SiteNav.vue        HeroIntro.vue      Showcase.vue
   src/landing/components/FeatureBento.vue   FeatureCard.vue    PrivacyStatement.vue
   src/landing/components/SourceSection.vue  FaqSection.vue     SiteFooter.vue
   src/landing/components/app/AppWindow.vue  AppTopBar.vue      AppSider.vue
   src/landing/components/app/CategoryGrid.vue  RecordRow.vue   StatusMenu.vue
   src/landing/components/app/ExportModal.vue   ShareModal.vue  CustomListRows.vue
   src/landing/components/app/Terminal.vue
   src/landing/data/categories.js   # slug, i18n key, colour, icon — the only source of the seven
   src/landing/data/demo.js         # records, lists, activity, terminal lines
   ```

3. `src/landing/data/categories.js` replaces the 14 hand-written cards, the 7 hero dots and the 7
   CSS category hues. It mirrors `Categories` in `src/theme.config.js`; a later step can make the
   cabinet read the same file.
4. Port one section at a time behind the screenshot diff, hero/showcase last because it owns the
   pinned scroll. The JS modules from phase 1 keep working as long as ids and classes survive; update
   a module and its template in the same commit.
5. Keep Lenis (`src/landing/lenis.js`) and the frame loop unchanged; drop nothing from
   `plans/001`–`012`.

**Done when** `dist/index.html` is statically rendered with all copy, no hydration warnings appear
in the console, and the three-viewport screenshot diff against the phase-2 baseline is empty.

### Phase 4 — i18n (2–3 days + translation)

1. Add a `landing` namespace to the eight existing `src/i18n/locales/*.json` files. Mock labels do
   not need new keys: reuse `categories.*`, `store.labels.*`, `export.*`, `publicProfile.*`,
   `timeline.sentences.*`, which are already translated.
2. Routes: `/` (en, `x-default`) plus `/ru/ /ro/ /uk/ /pl/ /fr/ /es/ /de/`. SSG emits
   `dist/<lang>/index.html`; confirm the host serves a directory index, and keep hash routes in
   `/cabinet/` untouched (`createWebHashHistory` leaves the subpaths free).
3. Head per route: `<html lang>`, `<title>`, `description`, `og:locale`, `og:image` as an absolute
   URL (today it is the relative `share.jpg`), uncomment the canonical, and emit the `hreflang`
   cluster including `x-default`.
4. Switcher: plain links to the sibling pages, the same eight flag codes as
   `src/components/base/ly-language-switcher`, state persisted in `localStorage('ly_i18n_locale')`
   so a later app visit opens in the same language. No client router, no redirect.
5. `sitemap.xml` generated at build from the route list; `robots.txt` points at it.
6. Numbers and relative dates through `Intl.RelativeTimeFormat` / `Intl.PluralRules`; the mock's
   "19 items · Updated 7 months ago" and the terminal output are localised too.
7. Guard: `scripts/check-locales.mjs` fails when a `landing.*` key is missing in any locale.

**Done when** each of the eight URLs renders its own language without JS, `hreflang` validates,
and `npm run build` produces eight HTML files under 60 KB gzipped each.

### Phase 5 — New sections (per section, ~0.5 day each)

A section is now: one component, one locale block, optionally one stage variant and one nav entry.
Checklist per section — one screen tall per `--padt`/`--padb`, a `prefers-reduced-motion` path, copy
in all eight locales, no new colour outside `--p-*`/`--stage-*`.

### Phase 6 — Hygiene (1–2 days)

- `SoftwareApplication` and `FAQPage` JSON-LD, generated from the same data module the FAQ renders
  from, so the structured data cannot drift from the page.
- `<link rel="preload" as="font" type="font/woff2" crossorigin>` for `OnestRegular` and
  `OnestMedium`; both are the LCP text's font.
- Remove the duplicated comment block at `index.html:55-66` and the dead declarations noted in
  phase 2.
- Playwright smoke (`tests/landing.spec.js`): tabs switch and hold, theme persists across reload,
  each locale link resolves, FAQ keeps one answer open, the terminal types once, no console errors,
  at 390/768/1440.
- CI: `npm run build`, `npm run lint`, `npx playwright test`, Lighthouse CI budget (mobile perf
  ≥ 95, LCP < 2.0 s, CLS < 0.02).

## Order and effort

| Phase | Work | Effort | Risk |
|---|---|---|---|
| 0 | Baseline | 0.5 d | low |
| 1 | Split CSS/JS | 1–2 d | low (mechanical) |
| 2 | Tokens + dark | 2–3 d | medium (194 literals, dark design calls) |
| 3 | Vue + SSG | 3–5 d | **high** (regression in the pinned hero) |
| 4 | i18n | 2–3 d + translation | medium (8 locales, host routing) |
| 5 | Sections | 0.5 d each | low |
| 6 | Hygiene | 1–2 d | low |

Phases 1 → 2 are strictly ordered: tokenising after the port would double the work. Phase 3 can
start while phase 4's copy extraction is being prepared, but not before phase 1 is merged. Phase 2
must not wait for phase 3 — it is the cheapest win on this list.

## Risks

- **R1 — the port breaks the scroll choreography.** Mitigation: phase 1 already isolates the nine
  effects; port section by section; hero and showcase last; screenshot diff at three widths after
  each; keep every id and class the modules query.
- **R2 — `vite-ssg` lags the installed Vue (3.2).** Fallback: a build script that imports the app
  factory and calls `renderToString` per route, writing `dist/<lang>/index.html`. Roughly 60 lines,
  no new runtime dependency.
- **R3 — tokenising shifts the light theme by a pixel.** Every token starts at the exact literal it
  replaces; the value changes only in the dark block.
- **R4 — translations drift from the app.** Same files, same keys, `check-locales.mjs` in CI, and a
  rule that the landing never introduces a status label the app does not have.
- **R5 — the host does not serve `/ru/`.** Verify with `vite preview` and the Railway deploy; if
  the static server has no directory-index setting, add an explicit rewrite for the eight paths.
- **R6 — eight pages inflate the build.** Irrelevant at ~60 KB per page; only the CI time grows.

## Verification for the whole set

```
npm run build && npm run lint
special-case-check: dist/index.html contains "A private media tracker", "Find the title in 4
catalogs", "Your media list stays" and all nine question summaries
node scripts/check-tokens.mjs && node scripts/check-locales.mjs
npx playwright test
```

Then walk 390 / 768 / 1440 px in light and dark, with reduced motion on and off: the hero pins and
steps three screens, the thumb lands flush, the nav tucks and returns, the statement reveals once,
the terminal types once, one FAQ answer is open at a time, the language link lands on translated
copy with the right `<html lang>`, and the console is empty.

## Open questions

1. **Do the app mockups follow the theme?** **Answered: yes.** The window and the fragments follow
   the theme in the app's own dark palette (`01-tokens.css`, second dark block).
2. **What happens to the closing band in dark?** **Answered: it stays dark.** It drops to `#0b0a09`
   against the `#131211` page and takes a `--p-inv-hairline` inset line, so it still reads as a
   separate slab without turning into a light band.
3. **Translations:** who reviews the seven non-English sets, and is `ru` the second priority after
   English? Machine-drafted copy that nobody reads is worse than English-only for the extra locales.
   Still open; phase 4 can ship the routes and the catalogs before this is settled, but its
   "done when" cannot.
