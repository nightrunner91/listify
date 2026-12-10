/* the arrow at the foot of the opening screen glides down to the window: Lenis carries the page
   when it is there, the browser's own smooth scroll otherwise. Reduced motion and motion off keep
   the direct jump, because the travel is the whole point of the move and nobody wants a slow one. */
const cue = document.querySelector('.hero__scroll')
const next = document.getElementById('showcase')
const still = matchMedia('(prefers-reduced-motion: reduce)')

if (cue && next) {
  const park = () => {
    const top = next.getBoundingClientRect().top + scrollY
    const direct = still.matches || document.documentElement.dataset.motion === 'off'
    if (window.__lenis) {
      window.__lenis.scrollTo(top, direct ? { immediate: true } : { duration: 1.1 })
    } else {
      scrollTo({
        top,
        behavior: direct ? 'auto' : 'smooth'
      })
    }
  }

  cue.addEventListener('click', event => {
    event.preventDefault()
    park()
  })
}
