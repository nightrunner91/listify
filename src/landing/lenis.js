import Lenis from 'lenis'
import 'lenis/dist/lenis.css'
import { isMotionOff } from '@/utils/motion.js'

/* Smooth scrolling for the landing page. Lenis runs on the browser's native scroll, so the
   scroll listeners below and the section anchors keep working; the option below leaves
   `prefers-reduced-motion` untouched (Lenis honors it by default). */
/* With animations switched off the page scrolls natively: no Lenis loop, no anchored easing. */
if (!isMotionOff() && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
  const lenis = new Lenis({
    autoRaf: true,
    anchors: true,
    stopInertiaOnNavigate: true,
  })

  /* the page's own scripts take the same instance for anchor moves */
  window.__lenis = lenis

  /* the capability guard can switch motion off after load; hand scrolling back to the browser */
  window.addEventListener('motionchange', event => {
    if (!event.detail?.off) return
    lenis.destroy()
    window.__lenis = null
  })
}
