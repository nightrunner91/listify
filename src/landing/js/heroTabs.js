import { requestFrame } from './scrollFrame.js'

/* the hero's five screens: one thumb slides under the pressed word so the pick's fill travels instead
   of jumping between boxes, and the tabs switch the window between Dashboard, Collection, List,
   Profile and Activity by hand. The section stays in normal flow: the wheel only scrolls the page. */
const heroTabsWrap = document.querySelector('.hero-stage__tabs')
const heroThumb = heroTabsWrap?.querySelector('.hero-tabs__thumb')
const heroTabs = [...document.querySelectorAll('.hero-tab')]
const heroPages = heroTabs.map(tab => document.getElementById(tab.getAttribute('aria-controls')))
const heroNav = [...document.querySelectorAll('.hero-stage .lf-nav[data-screen]')]
const heroShell = document.querySelector('.hero-stage .lf-shell--wide')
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
  if (!animate || !thumbW || document.documentElement.dataset.motion === 'off') {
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
  heroShell?.classList.toggle('is-profile', screen === 'profile' || screen === 'activity')
  placeHeroThumb()
}

heroTabs.forEach((tab, i) => tab.addEventListener('click', () => {
  if (i === heroIndex) return
  selectHeroTab(i)
}))

if (heroThumb) {
  heroTabsWrap.classList.add('is-dynamic')
  placeHeroThumb(false)
  const settle = () => {
    placeHeroThumb(false)
    requestFrame()
  }
  addEventListener('resize', settle, { passive: true })
  if (document.fonts?.ready) document.fonts.ready.then(settle)
  settle()
}
