import {
  createApp, createSSRApp 
} from 'vue'
import LandingPage from './LandingPage.vue'

/* The browser entry. The build prerenders the page into #landing (scripts/prerender.mjs), so the
   browser hydrates that markup. The dev server serves the shell with an empty container, where
   hydration has nothing to reuse: mount fresh instead, so the console stays quiet. */
const container = document.querySelector('#landing')

createAppOrHydrate().mount(container)
import('./effects.js')

function createAppOrHydrate() {
  return container.childElementCount ? createSSRApp(LandingPage) : createApp(LandingPage)
}

/* The shared motion layer starts on its own module. On this page the hero can arrive after it did:
   in development the app mounts into an empty container, and a slow build can mount past the layer's
   700 ms safety mark. Ask for the entrance once the layer is there; enter() itself refuses to run
   twice and leaves reduced motion and an off-screen hero alone. */
let heroAsked = false

function playHeroEntrance() {
  const ask = () => {
    if (heroAsked || !window.tasteMotion?.enter) return 0
    heroAsked = true
    window.tasteMotion.enter()
    return 1
  }
  if (window.tasteMotion?.enter) ask()
  let frames = 0
  const wait = () => {
    if (heroAsked || frames++ > 120) return
    ask()
    requestAnimationFrame(wait)
  }
  requestAnimationFrame(wait)
}

playHeroEntrance()
