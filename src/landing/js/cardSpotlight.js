/* the open cards' edge lights up under the pointer: one read and one write per frame at most */
if (matchMedia('(hover: hover) and (pointer: fine)').matches) {
  const still = matchMedia('(prefers-reduced-motion: reduce)')
  let card = null, px = 0, py = 0, queued = false
  const apply = () => {
    queued = false
    if (!card) return
    const rect = card.getBoundingClientRect()
    card.style.setProperty('--mcard-x', `${px - rect.left}px`)
    card.style.setProperty('--mcard-y', `${py - rect.top}px`)
  }
  document.addEventListener('pointermove', event => {
    if (still.matches || document.documentElement.dataset.motion === 'off') return
    const target = event.target instanceof Element ? event.target.closest('.card--open') : null
    if (!target) return
    card = target; px = event.clientX; py = event.clientY
    if (queued) return
    queued = true
    requestAnimationFrame(apply)
  }, { passive: true })
}
