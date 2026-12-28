/* the open cards' edge lights up under the pointer: one read and one write per frame at most.
   The MCP prompt bubbles use the same light, measured against the bubble so the spot lands on
   their own edge even though the message sits beside its avatar. */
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
    const target = event.target instanceof Element ? event.target : null
    let next = target ? target.closest('.card--open') : null
    if (!next) {
      const prompt = target ? target.closest('.mcp-prompt') : null
      next = prompt ? prompt.querySelector('.mcp-prompt__bubble') : null
    }
    if (!next) return
    card = next; px = event.clientX; py = event.clientY
    if (queued) return
    queued = true
    requestAnimationFrame(apply)
  }, { passive: true })
}
