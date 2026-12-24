# Visual and behaviour gates for the landing

Everything here runs against the built page (`npm run build` first) through Playwright's Chromium,
which is already installed with the repository.

| Command | What it does |
|---|---|
| `npm run visual:baseline` | Full-page screenshots at 390 / 768 / 1440, motion and reduced motion, light and dark, into `tests/visual/baseline/` |
| `npm run visual:capture -- <dir>` | The same capture into another directory (default `tests/visual/current`) |
| `npm run visual:diff -- <a> <b>` | Pixel diff of two capture directories; writes red overlays to `<b>/diff/` and exits 1 on any difference |
| `npm run visual:smoke` | 25 behaviour checks on the built page: tabs, thumb, nav tuck, footer corners, terminal typing, FAQ, privacy reveal, category tint, light/dark contrast, the theme cycle, system/account theme sync and its stored key, hydration warnings, console |
| `npm run visual:lighthouse` | Lighthouse 13 mobile and desktop JSON reports (downloads lighthouse through npx on first use) |

`tests/visual/baseline/` is the reference for plans 013 phases 3+: 12 images, both themes, three
widths, two motion modes. Light files keep their phase-1 names, dark files end in `-dark`. The theme
is set the way the page reads it — `localStorage.theme` before load — so the capture exercises the
real bootstrap rather than a patch. Do not re-capture the baseline to make a diff pass; replace it
only when a visual change is intended and reviewed.

The phase-2 baseline replaced the phase-1 one once the measured delta was a single new control: the
36px theme toggle in the nav (284 px per viewport, nothing else moved). It was replaced once more
after review: the dark palette went cool and deeper, and the toggle became two modes (light and dark,
starting light) instead of a light/dark/system cycle. The light shots did not move.

The capture scrolls the page once before taking the shot so the reveal-once effects (privacy
statement, terminal typing, category dots) have fired, then returns to the top. Two runs on the same
build are byte-identical, which is what makes pixel diffing a valid gate.
