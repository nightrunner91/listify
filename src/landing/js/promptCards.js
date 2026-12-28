/* the example prompts under the MCP flow rise a short way from below as each card scrolls into
   view, once: the observer lets go of a card the moment it lands, so scrolling back up and down
   never replays the move. The CSS owns the move with animation, this only decides when. */
const prompts = [...document.querySelectorAll('#mcp .mcp-prompt')]

if (prompts.length && !matchMedia('(prefers-reduced-motion: reduce)').matches &&
    document.documentElement.dataset.motion !== 'off') {
  prompts.forEach(card => card.classList.add('is-reveal'))
  try {
    const io = new IntersectionObserver(entries => {
      entries.forEach(entry => {
        if (!entry.isIntersecting) return
        const card = entry.target
        io.unobserve(card)
        card.classList.add('is-in')
        card.addEventListener('animationend', () => {
          card.classList.remove('is-reveal', 'is-in')
        }, { once: true })
      })
    }, {
      threshold: 0.1,
      rootMargin: '0px 0px -10% 0px'
    })
    prompts.forEach(card => io.observe(card))
  } catch {
    prompts.forEach(card => card.classList.remove('is-reveal'))
  }
}
