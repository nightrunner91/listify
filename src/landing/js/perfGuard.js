/* Runtime safety net for the capability gate in landing-motion-auto.js. Hardware hints are absent
   on some browsers (Safari exposes no deviceMemory) and wrong on some GPUs, so after the page has
   settled, watch the browser's frame clock for a short window. If it holds under 24 fps, flag the
   session, switch the page to its static mode and reload once so every script starts still. The
   flag is session-scoped and never overwrites the visitor's own motion preference. */
const KEY = 'listify:motion-lite'
const SAMPLE_MS = 1500
const WARMUP_MS = 1200
const MIN_FPS = 24

const root = document.documentElement
const reduced = matchMedia('(prefers-reduced-motion: reduce)')

if (root.dataset.motion !== 'off' && !reduced.matches && !navigator.webdriver) {
  const degrade = () => {
    let stored = false
    try {
      sessionStorage.setItem(KEY, '1')
      stored = sessionStorage.getItem(KEY) === '1'
    } catch { /* private mode: switch this page only */ }
    root.dataset.motionAuto = 'frames'
    root.dataset.motion = 'off'
    root.classList.add('m-enter-done')
    window.dispatchEvent(new CustomEvent('motionchange', { detail: { off: true } }))
    if (stored) location.reload()
  }

  const sample = () => {
    if (document.hidden || root.dataset.motion === 'off') return
    let frames = 0
    let start = 0
    const step = now => {
      if (document.hidden || root.dataset.motion === 'off') return
      if (!start) start = now
      frames += 1
      if (now - start < SAMPLE_MS) {
        requestAnimationFrame(step)
        return
      }
      if (frames * 1000 / (now - start) < MIN_FPS) degrade()
    }
    requestAnimationFrame(step)
  }

  const schedule = () => setTimeout(sample, WARMUP_MS)
  if (document.readyState === 'complete') schedule()
  else addEventListener('load', schedule, { once: true })
}
