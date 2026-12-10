/* The opening screen's seven categories take turns lighting the hero: every few seconds one of them
   lays its hue under the words, lifts its dot in the key and fills its pill in that hue with white
   words, the way a pointed pill fills. The order is reshuffled every seven picks, so the cycle reads
   as random and still visits every category before it repeats one. The pointer takes the wheel: while
   it rests in the pill row the cycle holds, and a short beat after it leaves the row the cycle carries
   on from a fresh pick. The gaps between the pills stay with the row, so sweeping across it never
   flashes the bare paper between two badges. Colour comes from the pill's own --c, so the wash, the
   fill and the dot always agree.

   Reduced motion and the page's motion switch keep the page still: the cycle does not run, and only
   the pointer's own tint answers. The cycle also waits while the page is hidden or the hero is off
   screen. */
const hero = document.querySelector('.hero--intro')
const lead = document.querySelector('.hero__lead--cats')

if (hero && lead) {
  const pills = [...lead.querySelectorAll('.cat-pill')]
  const strip = hero.querySelector('.cat-strip')
  const dots = strip ? [...strip.querySelectorAll('i')] : []
  const hues = pills.map(pill => pill.style.getPropertyValue('--c').trim())
  const hoverable = matchMedia('(hover: hover) and (pointer: fine)')
  const still = matchMedia('(prefers-reduced-motion: reduce)')
  const root = document.documentElement

  const CYCLE = 5000
  const LEAD_IN = 1400
  const RESUME = 1200

  let timer = 0
  let paused = false
  let onScreen = true
  let current = -1
  let bag = []

  const canCycle = () => !still.matches && root.dataset.motion !== 'off'

  const show = index => {
    const hue = hues[index]
    if (!hue) return
    current = index
    hero.style.setProperty('--cat-tint', hue)
    hero.classList.add('is-cat-tint')
    strip?.classList.add('is-picking')
    dots.forEach((dot, i) => dot.classList.toggle('is-lit', i === index))
    pills.forEach((pill, i) => pill.classList.toggle('is-active', i === index))
  }

  const clear = () => {
    hero.classList.remove('is-cat-tint')
    strip?.classList.remove('is-picking')
    dots.forEach(dot => dot.classList.remove('is-lit'))
    pills.forEach(pill => pill.classList.remove('is-active'))
  }

  const refill = () => {
    bag = hues.map((_, i) => i)
    for (let i = bag.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1))
      ;[bag[i], bag[j]] = [bag[j], bag[i]]
    }
  }

  const take = () => {
    if (!bag.length) refill()
    /* the next pick never repeats the hue on screen, even where two bags meet */
    if (bag[0] === current && bag.length > 1) {
      const j = 1 + Math.floor(Math.random() * (bag.length - 1))
      ;[bag[0], bag[j]] = [bag[j], bag[0]]
    }
    return bag.shift()
  }

  const tick = () => {
    timer = 0
    if (paused || !onScreen || document.hidden || !canCycle()) return
    show(take())
    schedule()
  }

  const stop = () => { clearTimeout(timer); timer = 0 }
  const schedule = (delay = CYCLE) => { stop(); timer = setTimeout(tick, delay) }

  if (hoverable.matches) {
    lead.addEventListener('pointerover', event => {
      const pill = event.target.closest?.('.cat-pill')
      if (!pill) return
      const index = pills.indexOf(pill)
      if (!hues[index]) return
      paused = true
      stop()
      show(index)
    })
    lead.addEventListener('pointerout', event => {
      /* the gaps between the pills belong to the row: moving across them keeps the pointer's pick,
         so the wash never drops to the bare paper between two badges. Only leaving the whole lead
         hands the row back to the cycle, which carries on from a fresh pick a beat later; the tidied
         pick stays on screen until that pick arrives, so there is no grey flash in between. */
      const to = event.relatedTarget
      if (to instanceof Element && to.closest('.hero__lead--cats')) return
      paused = false
      if (canCycle()) schedule(RESUME)
      else clear()
    })
  }

  document.addEventListener('visibilitychange', () => {
    if (document.hidden) stop()
    else if (!paused && canCycle()) schedule(RESUME)
  })

  still.addEventListener?.('change', () => {
    if (!canCycle()) { stop(); clear() }
    else if (!paused) schedule(LEAD_IN)
  })

  if ('IntersectionObserver' in window) {
    new IntersectionObserver(entries => {
      onScreen = entries[0].isIntersecting
      if (!onScreen) stop()
      else if (!paused && canCycle()) schedule(RESUME)
    }).observe(hero)
  }

  if (canCycle()) schedule(LEAD_IN)
}
