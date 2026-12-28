# Visual and behaviour gates for the landing

Everything here runs against the built page (`npm run build` first) through Playwright's Chromium,
which is already installed with the repository.

| Command | What it does |
|---|---|
| `npm run visual:baseline` | Full-page screenshots at 390 / 768 / 1440, motion and reduced motion, light and dark, into `tests/visual/baseline/` |
| `npm run visual:capture -- <dir>` | The same capture into another directory (default `tests/visual/current`) |
| `npm run visual:diff -- <a> <b>` | Pixel diff of two capture directories; writes red overlays to `<b>/diff/` and exits 1 on any difference |
| `npm run visual:smoke` | 25 behaviour checks on the built page: tabs, thumb, nav tuck, footer corners, terminal typing, FAQ, privacy reveal, category tint, light/dark contrast, the theme cycle, system/account theme sync and its stored key, hydration warnings, console |
| `npm run visual:lighthouse` | Lighthouse 13 reports for landing (mobile + desktop), cabinet login/register/start (mobile) and `/u/ivy_mochi` (mobile); writes `summary.txt` and exits 1 when a target misses |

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

## Lighthouse baseline

`npm run visual:lighthouse` (or `node scripts/visual/lighthouse.mjs <outDir>`) starts `vite preview`
on port 4318; preview proxies `/api` to `http://127.0.0.1:3001` (override with `PREVIEW_API_PROXY`),
so the cabinet runs against the local API on the same origin. Pass `LIGHTHOUSE_URL` to measure
another server instead.

The `/cabinet/#/start` target is authenticated. Provide either a ready cookie or test credentials:

```bash
LIGHTHOUSE_COOKIE="listify_refresh=..." npm run visual:lighthouse
LIGHTHOUSE_EMAIL=you@example.com LIGHTHOUSE_PASSWORD=... npm run visual:lighthouse
```

Credential login also logs the session out after the run so repeated baselines stay clean. Without
auth the start target is skipped and the other pages still run. The committed reference lives in
`tests/visual/baseline/lighthouse/`: `mobile.json` and `desktop.json` for the landing, one
`<target>-mobile.json` per cabinet/public page, and `summary.txt`.

Targets enforced by the script: mobile performance ≥ 75 and accessibility ≥ 95 on cabinet login and
start, accessibility ≥ 95 on register, the public profile and the landing mobile report. The cabinet
is `noindex` on purpose, so its SEO score is informational. Anonymous cabinet loads log one expected
401 from the `/auth/refresh` cookie probe, which keeps best-practices at 96 rather than 100.
