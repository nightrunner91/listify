#!/usr/bin/env node
/**
 * Behaviour smoke for the landing, run against `vite preview` (so: after `npm run build`).
 *
 *   node scripts/visual/smoke.mjs [baseUrl]
 *
 * Covers what the screenshot diff cannot see: the tabs' pick and thumb, the nav's tuck, the
 * footer's corners, the terminal's typing, one FAQ answer at a time, the privacy reveal, the
 * category tint and an empty console. Exits 1 when anything fails.
 */
import { chromium } from 'playwright'
import { startPreview } from './preview.mjs'

const PORT = 4320
const explicitBase = process.argv[2]
const preview = explicitBase ? null : await startPreview(PORT)
const base = explicitBase ?? preview.url

const browser = await chromium.launch()
const context = await browser.newContext({
  viewport: {
    width: 1440,
    height: 900,
  },
  deviceScaleFactor: 1,
})
const page = await context.newPage()
const errors = []
const warnings = []
page.on('console', message => {
  if (message.type() === 'error') errors.push(message.text())
  if (message.type() === 'warning') warnings.push(message.text())
})
page.on('pageerror', error => errors.push(String(error)))

const results = {}
const check = (name, ok, detail = '') => {
  results[name] = {
    ok,
    detail,
  }
}

/* Lenis owns the page's smooth scroll: drive it directly, or a native jump fights its animation */
async function scrollToY(target) {
  const reached = await page.evaluate(y => {
    const top = Math.max(0, Math.min(y, document.documentElement.scrollHeight - innerHeight))
    if (window.__lenis) window.__lenis.scrollTo(top, { immediate: true })
    else scrollTo(0, top)
    return top
  }, target)
  await page.waitForFunction(y => Math.abs(scrollY - y) <= 2, reached)
  /* the shared frame writes classes and radii on the next scroll frame */
  await page.waitForTimeout(350)
}

async function scrollToSection(selector) {
  await page.evaluate(name => {
    const element = document.querySelector(name)
    const top = element.getBoundingClientRect().top + scrollY -
      (innerHeight - element.offsetHeight) / 2
    if (window.__lenis) window.__lenis.scrollTo(top, { immediate: true })
    else scrollTo(0, top)
  }, selector)
  await page.waitForTimeout(350)
}

try {
  await page.goto(base, { waitUntil: 'load' })
  await page.waitForTimeout(2600)

  /* the landing sheet is a real stylesheet, not injected by a module */
  const sheets = await page.evaluate(() => [...document.styleSheets].map(sheet => ({
    href: sheet.href,
    app: (() => {
      try {
        return [...sheet.cssRules].some(rule => (rule.selectorText ?? '').includes('.lf-app'))
      } catch {
        return false
      }
    })(),
  })))
  const background = await page.evaluate(() => getComputedStyle(document.body).backgroundColor)
  check('landing stylesheet linked', sheets.some(sheet => sheet.app), sheets.filter(sheet => sheet.href).map(sheet => sheet.href).join(' '))
  check('paper background', background === 'rgb(248, 247, 243)', background)

  await page.click('#tab-shows')
  await page.waitForTimeout(600)
  const tabState = await page.evaluate(() => {
    const tabs = [...document.querySelectorAll('.hero-tab')]
    const thumb = document.querySelector('.hero-tabs__thumb')
    const active = tabs.find(tab => tab.getAttribute('aria-pressed') === 'true')
    const tabRect = active.getBoundingClientRect()
    const thumbRect = thumb.getBoundingClientRect()
    return {
      pressed: tabs.map(tab => tab.getAttribute('aria-pressed')).join(','),
      dx: Math.abs(thumbRect.left - tabRect.left),
      dw: Math.abs(thumbRect.width - tabRect.width),
      hidden: [...document.querySelectorAll('[id^="panel-"]')].map(panel => panel.getAttribute('aria-hidden')).join(','),
    }
  })
  check('one tab pressed', tabState.pressed === 'false,true,false,false,false', tabState.pressed)
  check('thumb lands flush', tabState.dx < 1 && tabState.dw < 1, `dx=${tabState.dx.toFixed(2)} dw=${tabState.dw.toFixed(2)}`)
  check('panels swap', tabState.hidden === 'true,false,true,true,true', tabState.hidden)

  await scrollToY(1400)
  check('nav tucks on scroll down', await page.evaluate(() =>
    document.querySelector('header.nav').classList.contains('is-tucked')))
  /* 300 is above the pinned showcase, where the bar is hidden on purpose */
  await scrollToY(300)
  check('nav returns on scroll up', await page.evaluate(() =>
    !document.querySelector('header.nav').classList.contains('is-tucked')))

  await scrollToY(await page.evaluate(() => document.documentElement.scrollHeight))
  const footer = await page.evaluate(() => ({
    radius: getComputedStyle(document.getElementById('start')).borderTopLeftRadius,
    dataset: document.getElementById('start').dataset.footR,
  }))
  check('footer radius flattens', parseFloat(footer.radius) < 1, `radius=${footer.radius} data=${footer.dataset}`)

  await scrollToSection('#source')
  await page.waitForFunction(() =>
    !document.querySelector('.lf-term__caret') &&
    [...document.querySelectorAll('#source .lf-term__body > p')].every(line =>
      getComputedStyle(line).visibility !== 'hidden'), null, { timeout: 15000 })
  const terminal = await page.evaluate(() => ({
    text: document.querySelector('#source .lf-term__body').innerText.length,
    caret: Boolean(document.querySelector('.lf-term__caret')),
  }))
  check('terminal typed, caret gone', terminal.text > 0 && !terminal.caret, JSON.stringify(terminal))

  await page.click('#faq details:nth-of-type(2) summary')
  await page.waitForTimeout(300)
  await page.click('#faq details:nth-of-type(4) summary')
  await page.waitForTimeout(300)
  const openAnswers = await page.evaluate(() => [...document.querySelectorAll('#faq details')].filter(item => item.open).length)
  check('one FAQ open', openAnswers === 1, String(openAnswers))

  await scrollToSection('#privacy')
  await page.waitForFunction(() =>
    document.querySelector('#privacy .mo-la__type.is-in') !== null, null, { timeout: 5000 })
  const reveal = await page.evaluate(() => ({
    words: document.querySelectorAll('#privacy .mo-wd').length,
    shown: document.querySelector('#privacy .mo-la__type').classList.contains('is-in'),
  }))
  check('privacy statement reveals', reveal.words >= 5 && reveal.shown, JSON.stringify(reveal))

  await scrollToY(0)
  await page.locator('.cat-pill').first().hover()
  await page.waitForTimeout(400)
  const tint = await page.evaluate(() => ({
    on: document.querySelector('.hero--intro').classList.contains('is-cat-tint'),
    picking: document.querySelector('.cat-strip').classList.contains('is-picking'),
    lit: document.querySelectorAll('.cat-strip i.is-lit').length,
  }))
  check('category tint on hover', tint.on && tint.picking && tint.lit === 1, JSON.stringify(tint))

  /* WCAG AA on body text and links, read from the tokens themselves in both themes */
  const contrastPairs = [
    ['ink', '--p-ink', '--p-bg'],
    ['muted', '--p-muted', '--p-bg'],
    ['accent (links)', '--p-accent', '--p-bg'],
    ['action label', '--p-action-ink', '--p-action'],
    ['inverse ink', '--p-inv-ink', '--p-inv-bg'],
    ['inverse muted', '--p-inv-muted', '--p-inv-bg'],
    ['mock ink', '--lf-ink', '--lf-bg'],
    ['mock soft', '--lf-soft', '--lf-bg'],
    ['mock teal', '--lf-teal-ink', '--lf-bg'],
  ]
  const readContrast = pairs => page.evaluate(list => {
    const root = document.documentElement
    const parse = value => {
      const probe = document.createElement('span')
      probe.style.color = value
      document.body.append(probe)
      const result = getComputedStyle(probe).color
      probe.remove()
      const channels = result.match(/[\d.]+/g).map(Number)
      return {
        r: channels[0],
        g: channels[1],
        b: channels[2],
        a: channels[3] ?? 1,
      }
    }
    const read = name => getComputedStyle(root).getPropertyValue(name).trim()
    const over = (foreground, background) => ({
      r: foreground.r * foreground.a + background.r * (1 - foreground.a),
      g: foreground.g * foreground.a + background.g * (1 - foreground.a),
      b: foreground.b * foreground.a + background.b * (1 - foreground.a),
    })
    const lum = color => {
      const channel = value => {
        const c = value / 255
        return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4
      }
      return 0.2126 * channel(color.r) + 0.7152 * channel(color.g) + 0.0722 * channel(color.b)
    }
    return list.map(([name, fgName, bgName]) => {
      const background = parse(read(bgName))
      const foreground = over(parse(read(fgName)), background)
      const [high, low] = [lum(foreground), lum(background)].sort((a, b) => b - a)
      return {
        name,
        ratio: (high + 0.05) / (low + 0.05),
      }
    })
  }, pairs)
  const ratios = async label => {
    const rows = await readContrast(contrastPairs)
    const worst = rows.reduce((min, row) => (row.ratio < min.ratio ? row : min), rows[0])
    check(`${label} contrast AA`, worst.ratio >= 4.5, worst.name + ' ' + worst.ratio.toFixed(2))
  }
  await ratios('light')

  /* the theme control: two modes, starting light; one click flips, the choice lands in the same
     localStorage key the cabinet writes */
  check('starts light', await page.evaluate(() =>
    document.documentElement.dataset.theme === 'light'))
  await page.click('.theme-toggle')
  await page.waitForTimeout(400)
  const dark = await page.evaluate(() => ({
    theme: document.documentElement.dataset.theme,
    stored: localStorage.getItem('theme'),
    meta: document.querySelector('meta[name="theme-color"]')?.getAttribute('content'),
    paper: getComputedStyle(document.documentElement).getPropertyValue('--p-bg').trim(),
    sun: getComputedStyle(document.querySelector('.theme-toggle__sun')).display,
    moon: getComputedStyle(document.querySelector('.theme-toggle__moon')).display,
  }))
  check('one click reaches dark', dark.theme === 'dark' && dark.stored === 'dark', JSON.stringify(dark))
  check('browser chrome follows the paper', dark.meta?.toLowerCase() === dark.paper.toLowerCase(), `${dark.meta} vs ${dark.paper}`)
  check('dark shows the sun', dark.sun !== 'none' && dark.moon === 'none', `${dark.sun}/${dark.moon}`)
  await ratios('dark')

  await page.reload({ waitUntil: 'load' })
  await page.waitForTimeout(900)
  check('dark survives a reload', await page.evaluate(() =>
    document.documentElement.dataset.theme === 'dark'))
  await page.click('.theme-toggle')
  await page.waitForTimeout(400)
  check('one click returns light', await page.evaluate(() =>
    document.documentElement.dataset.theme === 'light' && localStorage.getItem('theme') === 'light'))

  /* the cabinet's contract: 'system' follows the OS, a saved account setting wins on load and a
     landing click writes the choice back to /api/settings */
  await page.emulateMedia({ colorScheme: 'dark' })
  await page.evaluate(() => localStorage.setItem('theme', 'system'))
  await page.reload({ waitUntil: 'load' })
  await page.waitForTimeout(900)
  check('system mode follows a dark OS', await page.evaluate(() =>
    document.documentElement.dataset.theme === 'dark'))
  await page.click('.theme-toggle')
  await page.waitForTimeout(400)
  check('a click turns system dark into explicit light', await page.evaluate(() =>
    document.documentElement.dataset.theme === 'light' && localStorage.getItem('theme') === 'light'))

  const savedThemes = []
  await context.route('**/settings', async route => {
    const request = route.request()
    if (request.method() === 'PUT') {
      const body = request.postDataJSON()
      savedThemes.push(body.theme)
      return route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify(body),
      })
    }
    return route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({ theme: 'dark' }),
    })
  })
  await context.route('**/auth/refresh', route =>
    route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({ accessToken: 'smoke-token' }),
    }))
  await page.evaluate(() => {
    localStorage.setItem('listify_user', JSON.stringify({
      id: 1,
      username: 'Smoke',
    }))
    localStorage.setItem('theme', 'light')
  })
  await page.reload({ waitUntil: 'load' })
  await page.waitForTimeout(900)
  check('account setting dark applies on load', await page.evaluate(() =>
    document.documentElement.dataset.theme === 'dark' && localStorage.getItem('theme') === 'dark'))
  await page.click('.theme-toggle')
  await page.waitForTimeout(500)
  check('landing writes its choice to /settings', savedThemes.length === 1 && savedThemes[0] === 'light', JSON.stringify(savedThemes))

  /* Vue says so in the console when the server's markup and the browser's tree disagree */
  const vueWarnings = warnings.filter(text => text.includes('[Vue warn]') || /hydrat/i.test(text))
  check('no hydration warnings', vueWarnings.length === 0, vueWarnings.join(' | '))
  check('console clean', errors.length === 0, errors.join(' | '))
} finally {
  await browser.close()
  preview?.stop()
}

let failed = 0
for (const [name, result] of Object.entries(results)) {
  if (!result.ok) failed += 1
  console.log(`${result.ok ? 'ok  ' : 'FAIL'} ${name}${result.detail ? ` — ${result.detail}` : ''}`)
}
if (!Object.keys(results).length) {
  console.error('nothing was checked')
  process.exitCode = 1
} else if (failed) {
  console.error(`\n${failed} checks failed`)
  process.exitCode = 1
} else {
  console.log('\nall checks passed')
}
