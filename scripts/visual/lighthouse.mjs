#!/usr/bin/env node
/**
 * Lighthouse baseline for the built landing, cabinet and public pages.
 *
 *   node scripts/visual/lighthouse.mjs tests/visual/baseline/lighthouse
 *
 * Starts `vite preview` and runs Lighthouse 13 through the Chromium that Playwright already
 * installed, so no extra browser is needed. The first run downloads lighthouse through npx; later
 * runs reuse the npm cache. Pass LIGHTHOUSE_URL to measure an already running build instead.
 *
 * The cabinet's /start page needs a signed-in session. Pass either a ready cookie or credentials:
 *
 *   LIGHTHOUSE_COOKIE="listify_refresh=..." node scripts/visual/lighthouse.mjs
 *   LIGHTHOUSE_EMAIL=... LIGHTHOUSE_PASSWORD=... \
 *     LIGHTHOUSE_API_URL=http://127.0.0.1:3001 node scripts/visual/lighthouse.mjs
 *
 * Without them the authenticated target is skipped; the other pages still run.
 */
import { spawn } from 'node:child_process'
import {
  mkdir, readFile, writeFile
} from 'node:fs/promises'
import {
  join, resolve
} from 'node:path'
import { chromium } from 'playwright'
import { startPreview } from './preview.mjs'

const PORT = Number(process.env.LIGHTHOUSE_PORT || 4318)
const outDir = resolve(process.argv[2] ?? 'tests/visual/lighthouse')
const externalUrl = process.env.LIGHTHOUSE_URL?.replace(/\/+$/, '')
const profilePath = process.env.LIGHTHOUSE_PROFILE || '/u/ivy_mochi'

const formFactors = {
  mobile: {
    name: 'mobile',
    args: ['--form-factor=mobile']
  },
  desktop: {
    name: 'desktop',
    args: ['--preset=desktop']
  },
}

/* The landing keeps the original mobile.json / desktop.json names. Cabinet and public pages add
   one mobile report each. */
const targets = [
  {
    name: 'landing',
    path: '/',
    formFactors: [formFactors.mobile, formFactors.desktop],
    file: factor => `${factor.name}.json`,
  },
  {
    name: 'cabinet-login',
    path: '/cabinet/#/login',
    formFactors: [formFactors.mobile],
    file: factor => `cabinet-login-${factor.name}.json`,
  },
  {
    name: 'cabinet-register',
    path: '/cabinet/#/register',
    formFactors: [formFactors.mobile],
    file: factor => `cabinet-register-${factor.name}.json`,
  },
  {
    name: 'cabinet-start',
    path: '/cabinet/#/start',
    auth: true,
    formFactors: [formFactors.mobile],
    file: factor => `cabinet-start-${factor.name}.json`,
  },
  {
    name: 'public-profile',
    path: profilePath,
    formFactors: [formFactors.mobile],
    file: factor => `public-profile-${factor.name}.json`,
  },
]

/* The release gate: mobile login/start must stay fast, and every cabinet/public screen keeps
   accessibility at AA-level Lighthouse scores. */
const goals = [
  {
    target: 'landing',
    formFactor: 'mobile',
    metrics: { accessibility: 95 }
  },
  {
    target: 'cabinet-login',
    formFactor: 'mobile',
    metrics: {
      performance: 75,
      accessibility: 95
    }
  },
  {
    target: 'cabinet-register',
    formFactor: 'mobile',
    metrics: { accessibility: 95 }
  },
  {
    target: 'cabinet-start',
    formFactor: 'mobile',
    metrics: {
      performance: 75,
      accessibility: 95
    }
  },
  {
    target: 'public-profile',
    formFactor: 'mobile',
    metrics: { accessibility: 95 }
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

async function resolveAuth() {
  if (process.env.LIGHTHOUSE_COOKIE) {
    return {
      cookie: process.env.LIGHTHOUSE_COOKIE,
      cleanup: async () => {},
    }
  }
  const email = process.env.LIGHTHOUSE_EMAIL
  const password = process.env.LIGHTHOUSE_PASSWORD
  if (!email || !password) return null

  const apiUrl = (process.env.LIGHTHOUSE_API_URL || process.env.VITE_API_URL || 'http://127.0.0.1:3001')
    .replace(/\/+$/, '')
  const apiPath = apiUrl.endsWith('/api') ? apiUrl : `${apiUrl}/api`
  const response = await fetch(`${apiPath}/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      email,
      password
    }),
  })
  if (!response.ok) {
    throw new Error(`lighthouse login failed: ${apiPath}/auth/login answered ${response.status}`)
  }
  const data = await response.json().catch(() => null)
  const headers = response.headers.getSetCookie?.()
    ?? [response.headers.get('set-cookie')].filter(Boolean)
  const cookie = headers
    .map(header => header.split(';')[0])
    .filter(Boolean)
    .join('; ')
  if (!cookie) throw new Error('lighthouse login succeeded without a Set-Cookie header')

  return {
    cookie,
    /* Leave the account clean: each run starts with one session, and logout clears its rotated
       tokens so repeated baselines cannot slow the refresh lookup down. */
    cleanup: async () => {
      if (!data?.accessToken) return
      await fetch(`${apiPath}/auth/logout`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${data.accessToken}` },
      }).catch(() => {})
    },
  }
}

const pageUrl = (base, path) => {
  const root = base.replace(/\/+$/, '')
  return path === '/' ? `${root}/` : `${root}${path}`
}

async function main() {
  await mkdir(outDir, { recursive: true })
  const auth = await resolveAuth()
  const cookie = auth?.cookie ?? null
  const preview = externalUrl ? null : await startPreview(PORT)
  const base = externalUrl ?? preview.url
  const captured = []
  const skipped = []

  try {
    for (const target of targets) {
      const url = pageUrl(base, target.path)
      for (const factor of target.formFactors) {
        if (target.auth && !cookie) {
          skipped.push(`${target.name} ${factor.name} (no LIGHTHOUSE_COOKIE or LIGHTHOUSE_EMAIL/PASSWORD)`)
          continue
        }
        const output = join(outDir, target.file(factor))
        const args = [
          '--yes', 'lighthouse@13', url,
          '--output=json',
          `--output-path=${output}`,
          '--only-categories=performance,accessibility,best-practices,seo',
          '--chrome-flags=--headless=new --no-sandbox --disable-gpu',
          ...factor.args,
        ]
        if (target.auth) args.push(`--extra-headers=${JSON.stringify({ Cookie: cookie })}`)
        await run('npx', args, {
          env: {
            ...process.env,
            CHROME_PATH: chromium.executablePath()
          }
        })
        captured.push({
          target: target.name,
          formFactor: factor.name,
          file: output,
        })
        console.log(`captured ${output}`)
      }
    }
  } finally {
    preview?.stop()
    await auth?.cleanup()
  }

  const rows = []
  for (const item of captured) {
    const report = JSON.parse(await readFile(item.file, 'utf8'))
    const audit = id => report.audits[id]?.displayValue ?? '—'
    const score = id => Math.round((report.categories[id]?.score ?? 0) * 100)
    const row = {
      ...item,
      scores: {
        performance: score('performance'),
        accessibility: score('accessibility'),
        bestPractices: score('best-practices'),
        seo: score('seo'),
      },
      metrics: {
        fcp: audit('first-contentful-paint'),
        lcp: audit('largest-contentful-paint'),
        tbt: audit('total-blocking-time'),
        cls: audit('cumulative-layout-shift'),
      },
    }
    rows.push(row)
    const {
      scores, metrics
    } = row
    console.log(
      `${`${item.target} ${item.formFactor}`.padEnd(24)} ` +
      `perf ${scores.performance} a11y ${scores.accessibility} ` +
      `bp ${scores.bestPractices} seo ${scores.seo} | FCP ${metrics.fcp} ` +
      `LCP ${metrics.lcp} TBT ${metrics.tbt} CLS ${metrics.cls}`,
    )
  }

  const goalResults = goals.map(goal => {
    const row = rows.find(item => item.target === goal.target && item.formFactor === goal.formFactor)
    const checks = Object.entries(goal.metrics).map(([metric, minimum]) => {
      const actual = row?.scores[metric]
      return {
        metric,
        minimum,
        actual,
        ok: actual !== undefined && actual >= minimum,
      }
    })
    return {
      ...goal,
      checks,
      ok: checks.every(check => check.ok),
    }
  })

  const summary = []
  for (const row of rows) {
    const {
      scores, metrics
    } = row
    summary.push(
      `${`${row.target} ${row.formFactor}`.padEnd(24)} ` +
      `perf ${scores.performance} a11y ${scores.accessibility} ` +
      `bp ${scores.bestPractices} seo ${scores.seo} | FCP ${metrics.fcp} ` +
      `LCP ${metrics.lcp} TBT ${metrics.tbt} CLS ${metrics.cls}`,
    )
  }
  summary.push('', 'targets:')
  for (const goal of goalResults) {
    for (const check of goal.checks) {
      summary.push(
        `${check.ok ? 'ok  ' : 'MISS'} ${goal.target} ${goal.formFactor} ` +
        `${check.metric} >= ${check.minimum} (${check.actual ?? 'not run'})`,
      )
    }
  }
  for (const item of skipped) summary.push(`skip ${item}`)

  await writeFile(join(outDir, 'summary.txt'), `${summary.join('\n')}\n`, 'utf8')
  console.log('\n' + summary.slice(summary.indexOf('targets:') + 1).join('\n'))
  if (goalResults.some(goal => !goal.ok)) process.exitCode = 1
}

main().catch(error => {
  console.error(error)
  process.exitCode = 1
})
