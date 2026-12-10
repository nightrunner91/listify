/* the arrow at the foot of the opening screen goes straight to the window, with no tween between */
const cue = document.querySelector('.hero__scroll')
const next = document.getElementById('showcase')

if (cue && next) {
  cue.addEventListener('click', event => {
    event.preventDefault()
    const top = next.getBoundingClientRect().top + scrollY
    if (window.__lenis) window.__lenis.scrollTo(top, { immediate: true })
    else scrollTo({
      top,
      behavior: 'auto' 
    })
  })
}
