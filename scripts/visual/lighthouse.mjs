#!/usr/bin/env node
/**
 * Lighthouse baseline for the built landing.
 *
 *   node scripts/visual/lighthouse.mjs tests/visual/baseline/lighthouse
 *
 * Starts `vite preview` and runs Lighthouse twice (mobile and desktop preset) through the
 * Chromium that Playwright already installed, so no extra browser is needed. The first run
 * downloads lighthouse through npx; later runs reuse the npm cache.
 */
import { spawn } from 'node:child_process'
import {
  mkdir, readFile 
} from 'node:fs/promises'
import {
  join, resolve 
} from 'node:path'
import { chromium } from 'playwright'
import { startPreview } from './preview.mjs'

const PORT = 4318
const outDir = resolve(process.argv[2] ?? 'tests/visual/lighthouse')
const runs = [
  {
    name: 'mobile',
    args: ['--form-factor=mobile'] 
  },
  {
    name: 'desktop',
    args: ['--preset=desktop'] 
  },
]

function run(command, args, options = {}) {
  return new Promise((done, fail) => {
    const child = spawn(command, args, {
      stdio: ['ignore', 'pipe', 'pipe'],
      ...options,
    })
    let err = ''
    child.stderr.on('data', chunk => { err += chunk })
    child.on('error', fail)
    child.on('close', code => {
      if (code === 0) done()
      else fail(new Error(`${command} exited ${code}\n${err.slice(-3000)}`))
    })
  })
}

async function main() {
  await mkdir(outDir, { recursive: true })
  const preview = await startPreview(PORT)

  try {
    for (const config of runs) {
      const target = join(outDir, `${config.name}.json`)
      await run('npx', [
        '--yes', 'lighthouse@13', preview.url,
        '--output=json',
        `--output-path=${target}`,
        '--only-categories=performance,accessibility,best-practices,seo',
        '--chrome-flags=--headless=new --no-sandbox --disable-gpu',
        ...config.args,
      ], {
        env: {
          ...process.env,
          CHROME_PATH: chromium.executablePath() 
        } 
      })
      console.log(`captured ${target}`)
    }
  } finally {
    preview.stop()
  }

  for (const config of runs) {
    const report = JSON.parse(await readFile(join(outDir, `${config.name}.json`), 'utf8'))
    const audit = id => report.audits[id]?.displayValue ?? '—'
    const score = id => Math.round((report.categories[id]?.score ?? 0) * 100)
    console.log(
      `${config.name.padEnd(8)} perf ${score('performance')} a11y ${score('accessibility')} ` +
      `bp ${score('best-practices')} seo ${score('seo')} | FCP ${audit('first-contentful-paint')} ` +
      `LCP ${audit('largest-contentful-paint')} TBT ${audit('total-blocking-time')} ` +
      `CLS ${audit('cumulative-layout-shift')}`,
    )
  }
}

main().catch(error => {
  console.error(error)
  process.exitCode = 1
})
