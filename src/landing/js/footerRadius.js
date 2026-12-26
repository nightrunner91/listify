import {
  onFrame, requestFrame
} from './scrollFrame.js'

/* the footer's top corners flatten as the page reaches its end, so the dark band lands flush with the
   last screen instead of staying a floating slab under the reader's feet */
const footer = document.getElementById('start')

if (footer) {
  const FLAT = 240
  const reduced = matchMedia('(prefers-reduced-motion: reduce)')
  const still = () => reduced.matches || document.documentElement.dataset.motion === 'off'
  let footR = 48
  const writeFoot = () => footer.style.setProperty('--foot-r', `${footR.toFixed(2)}px`)
  onFrame(() => {
    if (still()) return
    const gap = Math.max(0, footer.getBoundingClientRect().bottom - innerHeight)
    footR = Math.min(48, (gap / FLAT) * 48)
  }, () => {
    if (footer.dataset.footR === footR.toFixed(1)) return
    footer.dataset.footR = footR.toFixed(1)
    writeFoot()
  })
  reduced.addEventListener?.('change', () => {
    if (!still()) return
    footR = 0
    requestFrame()
  })
  if (still()) { footR = 0; writeFoot() }
  requestFrame()
}
