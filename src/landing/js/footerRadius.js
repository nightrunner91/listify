import {
  onFrame, requestFrame 
} from './scrollFrame.js'

/* the footer's top corners flatten as the page reaches its end, so the dark band lands flush with the
   last screen instead of staying a floating slab under the reader's feet */
const footer = document.getElementById('start')

if (footer) {
  const FLAT = 240
  const still = matchMedia('(prefers-reduced-motion: reduce)')
  let footR = 32
  const writeFoot = () => footer.style.setProperty('--foot-r', `${footR.toFixed(2)}px`)
  onFrame(() => {
    if (still.matches) return
    const gap = Math.max(0, footer.getBoundingClientRect().bottom - innerHeight)
    footR = Math.min(32, (gap / FLAT) * 32)
  }, () => {
    if (footer.dataset.footR === footR.toFixed(1)) return
    footer.dataset.footR = footR.toFixed(1)
    writeFoot()
  })
  still.addEventListener?.('change', () => {
    if (!still.matches) return
    footR = 0
    requestFrame()
  })
  if (still.matches) { footR = 0; writeFoot() }
  requestFrame()
}
