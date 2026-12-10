import {
  onFrame, requestFrame 
} from './scrollFrame.js'

/* the hero's three screens: one thumb slides under the pressed word so the pick's fill travels instead
   of jumping between boxes. On a desktop the hero pins for two extra screens and the wheel steps the
   window through Dashboard, Collection and List; the last step lets the page go on as usual. */
const heroSection = document.querySelector('.hero--stage')
const heroTabsWrap = document.querySelector('.hero-stage__tabs')
const heroThumb = heroTabsWrap?.querySelector('.hero-tabs__thumb')
const heroTabs = [...document.querySelectorAll('.hero-tab')]
const heroPages = heroTabs.map(tab => document.getElementById(tab.getAttribute('aria-controls')))
const heroNav = [...document.querySelectorAll('.hero-stage .lf-nav[data-screen]')]
const heroStill = matchMedia('(prefers-reduced-motion: reduce)')
const heroNarrow = matchMedia('(max-width: 1023px)')
let heroIndex = 0

let thumbX = 0
let thumbW = 0

function placeHeroThumb(animate = true) {
  const active = heroTabs.find(tab => tab.getAttribute('aria-pressed') === 'true')
  if (!heroThumb || !active || !heroTabsWrap) return
  const wrapRect = heroTabsWrap.getBoundingClientRect()
  const tabRect = active.getBoundingClientRect()
  const to = {
    x: tabRect.left - wrapRect.left - heroTabsWrap.clientLeft,
    w: tabRect.width 
  }
  if (!animate || !thumbW) {
    heroThumb.style.transition = 'none'
    heroThumb.style.width = `${to.w}px`
    heroThumb.style.transform = `translateX(${to.x}px) scaleX(1)`
    heroThumb.getBoundingClientRect()
    heroThumb.style.transition = ''
  } else {
    /* the size is set at once; the pill starts at the old size and place and settles to scale 1 */
    heroThumb.style.width = `${to.w}px`
    heroThumb.style.transition = 'none'
    heroThumb.style.transform = `translateX(${thumbX}px) scaleX(${thumbW / to.w})`
    heroThumb.getBoundingClientRect()
    heroThumb.style.transition = ''
    heroThumb.style.transform = `translateX(${to.x}px) scaleX(1)`
  }
  thumbX = to.x
  thumbW = to.w
}

function selectHeroTab(index) {
  heroIndex = index
  heroTabs.forEach((tab, i) => {
    const on = i === index
    tab.setAttribute('aria-pressed', String(on))
    heroPages[i].setAttribute('aria-hidden', String(!on))
  })
  const screen = heroTabs[index].dataset.screen
  heroNav.forEach(item => item.classList.toggle('is-on', item.dataset.screen === screen))
  placeHeroThumb()
}

/* the scroll travel under the pin: 0 at the first screen, 1 when the last step lets go */
function heroPinActive() {
  return heroSection && !heroStill.matches && !heroNarrow.matches &&
    document.documentElement.dataset.motion !== 'off'
}
function heroRange() {
  if (!heroPinActive()) return 0
  return Math.max(0, heroSection.offsetHeight - innerHeight)
}
function heroProgress() {
  const range = heroRange()
  if (!range) return 0
  const top = heroSection.getBoundingClientRect().top
  return Math.min(1, Math.max(0, -top / range))
}
function heroTabForProgress(p) {
  return p < 1 / 3 ? 0 : p < 2 / 3 ? 1 : 2
}

let heroNext = 0
let heroPark = 0          /* the stop a click is travelling to; 0 when none */
let heroParkUntil = 0

/* the pin derives the tab from the travel; a click parks it, and the travel must not talk over it */
function heroRead() {
  if (!heroPinActive()) { heroNext = heroIndex; return }
  if (heroPark) {
    if (Math.abs(scrollY - heroPark) <= 2 || performance.now() > heroParkUntil) heroPark = 0
    else { heroNext = heroIndex; return }
  }
  heroNext = heroTabForProgress(heroProgress())
}
function heroWrite() {
  if (heroNext !== heroIndex) selectHeroTab(heroNext)
}
onFrame(heroRead, heroWrite)

/* real input hands the park back to the reader */
for (const type of ['wheel', 'touchstart', 'keydown']) {
  addEventListener(type, () => { heroPark = 0 }, { passive: true })
}

heroTabs.forEach((tab, i) => tab.addEventListener('click', () => {
  if (i === heroIndex) return
  selectHeroTab(i)
  const range = heroRange()
  if (!range) return
  /* the wheel owns the pinned hero: a click parks the page at that step instead of flying past it */
  const stops = [0, 0.5, 0.9]
  const top = heroSection.getBoundingClientRect().top + scrollY + range * stops[i]
  heroPark = top
  heroParkUntil = performance.now() + 1600
  if (window.__lenis) window.__lenis.scrollTo(top, { immediate: heroStill.matches })
  else scrollTo({
    top,
    behavior: heroStill.matches ? 'auto' : 'smooth' 
  })
}))

if (heroThumb) {
  heroTabsWrap.classList.add('is-dynamic')
  placeHeroThumb(false)
  const settle = () => {
    placeHeroThumb(false)
    requestFrame()
  }
  addEventListener('resize', settle, { passive: true })
  heroStill.addEventListener?.('change', settle)
  heroNarrow.addEventListener?.('change', settle)
  if (document.fonts?.ready) document.fonts.ready.then(settle)
  settle()
}
