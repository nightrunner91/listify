#!/usr/bin/env node
/**
 * Full-page screenshots of the built landing page, for before/after diffs.
 *
 *   node scripts/visual/capture.mjs tests/visual/baseline
 *
 * The script builds nothing: run `npm run build` first. It starts `vite preview`, walks every
 * viewport in both motion modes, scrolls the page once so the reveal-once effects (privacy
 * statement, terminal typing, category dots) have fired, returns to the top and screenshots.
 *
 * Output: <dir>/<width>-<motion>.png plus meta.json with console errors and page height.
 */
import {
  mkdir, writeFile 
} from 'node:fs/promises'
import {
  join, resolve 
} from 'node:path'
import { chromium } from 'playwright'
import { startPreview } from './preview.mjs'

const PORT = 4317
const outDir = resolve(process.argv[2] ?? 'tests/visual/current')
const viewports = [
  {
    name: '390',
    width: 390,
    height: 844 
  },
  {
    name: '768',
    width: 768,
    height: 1024 
  },
  {
    name: '1440',
    width: 1440,
    height: 900 
  },
]
const modes = [
  {
    name: 'motion',
    reducedMotion: 'no-preference' 
  },
  {
    name: 'reduced',
    reducedMotion: 'reduce' 
  },
]
/* light keeps the phase-1 file names, so `visual:diff` against the baseline stays a valid gate */
const themes = [
  {
    name: 'light',
    suffix: '' 
  },
  {
    name: 'dark',
    suffix: '-dark' 
  },
]

const sleep = ms => new Promise(done => setTimeout(done, ms))

async function main() {
  await mkdir(outDir, { recursive: true })
  const preview = await startPreview(PORT)
  const browser = await chromium.launch()
  const meta = {
    url: preview.url,
    capturedAt: new Date().toISOString(),
    shots: [],
  }

  try {
    for (const viewport of viewports) {
      for (const mode of modes) {
        for (const theme of themes) {
          const context = await browser.newContext({
            viewport: {
              width: viewport.width,
              height: viewport.height,
            },
            deviceScaleFactor: 1,
            colorScheme: theme.name,
            reducedMotion: mode.reducedMotion,
          })
          /* the page's own bootstrap reads this key, so the capture takes the real path, not a hack */
          await context.addInitScript(name => {
            try { localStorage.setItem('theme', name) } catch { /* private mode */ }
          }, theme.name)
          const page = await context.newPage()
          const errors = []
          page.on('console', message => {
            if (message.type() === 'error') errors.push(message.text())
          })
          page.on('pageerror', error => errors.push(String(error)))

          await page.goto(preview.url, { waitUntil: 'load' })
          await page.waitForLoadState('networkidle')
          /* the enter transition ends at 700ms and the motion safety net at 2500ms */
          await sleep(2600)

          /* one walk down and back up: the three reveal-once sections start on the way through */
          const pageHeight = await page.evaluate(async () => {
            const step = Math.round(innerHeight * 0.75)
            for (let y = 0; y < document.documentElement.scrollHeight; y += step) {
              scrollTo(0, y)
              await new Promise(done => setTimeout(done, 90))
            }
            scrollTo(0, document.documentElement.scrollHeight)
            await new Promise(done => setTimeout(done, 300))
            scrollTo(0, 0)
            await new Promise(done => setTimeout(done, 300))
            return document.documentElement.scrollHeight
          })
          /* the terminal types on frames: give it time to finish before the shot */
          await sleep(1800)

          const file = join(outDir, `${viewport.name}-${mode.name}${theme.suffix}.png`)
          await page.screenshot({
            path: file,
            fullPage: true,
            animations: 'disabled',
          })
          await context.close()

          meta.shots.push({
            file: `${viewport.name}-${mode.name}${theme.suffix}.png`,
            viewport,
            motion: mode.name,
            theme: theme.name,
            pageHeight,
            errors,
          })
          console.log(`captured ${file} (${pageHeight}px tall, ${errors.length} console errors)`)
        }
      }
    }
  } finally {
    await browser.close()
    preview.stop()
  }

  await writeFile(join(outDir, 'meta.json'), `${JSON.stringify(meta, null, 2)}\n`)
  if (process.env.VISUAL_DEBUG) console.error(preview.log())
  const totalErrors = meta.shots.reduce((sum, shot) => sum + shot.errors.length, 0)
  if (totalErrors) {
    console.error(`\n${totalErrors} console/page errors were collected, see meta.json`)
    process.exitCode = 1
  }
}

main().catch(error => {
  console.error(error)
  process.exitCode = 1
})
