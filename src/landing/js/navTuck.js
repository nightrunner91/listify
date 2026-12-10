import {
  onFrame, requestFrame 
} from './scrollFrame.js'

/* the floating bar keeps out of the way: it leaves upward on a downward scroll and comes back on
   the first upward move, and it stays put near the top and while the mobile menu is open. The one
   exception is the tab player: while its screen is pinned the bar never appears, whichever way the
   page is scrolled, and the rule above resumes once the reader leaves that section. */
const nav = document.querySelector('header.nav')
const showcase = document.getElementById('showcase')

if (nav) {
  const TOP = 96
  const pinned = matchMedia('(min-width: 1024px) and (prefers-reduced-motion: no-preference)')
  let last = scrollY
  let tucked = nav.classList.contains('is-tucked')
  let tuckedNext = tucked
  let inTabsNow = false

  onFrame(() => {
    const y = Math.max(0, scrollY)
    inTabsNow = false
    if (showcase && pinned.matches && document.documentElement.dataset.motion !== 'off') {
      const r = showcase.getBoundingClientRect()
      inTabsNow = r.top <= 0 && r.bottom >= innerHeight
    }
    if (inTabsNow) { last = y; tuckedNext = true; return }
    const dy = y - last
    if (Math.abs(dy) < 4) { tuckedNext = tucked; return }
    last = y
    if (y <= TOP || nav.classList.contains('is-open')) { tuckedNext = false; return }
    tuckedNext = dy > 0
  }, () => {
    if (tuckedNext === tucked) return
    tucked = tuckedNext
    nav.classList.toggle('is-tucked', tucked)
  })
  pinned.addEventListener?.('change', requestFrame)
  requestFrame()
}
