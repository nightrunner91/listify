import {
  onFrame, requestFrame 
} from './scrollFrame.js'

/* the floating bar keeps out of the way: it leaves upward on a downward scroll and comes back on
   the first upward move, and it stays put near the top and while the mobile menu is open. */
const nav = document.querySelector('header.nav')

if (nav) {
  const TOP = 96
  let last = scrollY
  let tucked = nav.classList.contains('is-tucked')
  let tuckedNext = tucked

  onFrame(() => {
    if (document.documentElement.dataset.motion === 'off') { tuckedNext = false; return }
    const y = Math.max(0, scrollY)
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
  requestFrame()
}
