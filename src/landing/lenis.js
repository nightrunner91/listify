import Lenis from 'lenis'
import 'lenis/dist/lenis.css'

/* Smooth scrolling for the landing page. Lenis runs on the browser's native scroll, so the
   pinned hero, the scroll listeners below and the section anchors keep working; the option
   below leaves `prefers-reduced-motion` untouched (Lenis honors it by default). */
const lenis = new Lenis({
  autoRaf: true,
  anchors: true,
  stopInertiaOnNavigate: true,
})

/* the page's own scripts take the same instance: the hero tabs park the wheel at a pin step */
window.__lenis = lenis
