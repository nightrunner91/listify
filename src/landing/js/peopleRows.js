/* The public-profile ribbons.

   Each rail is a horizontal scroller. One set of cards is the accessible copy; before it and after
   it sit copies that are aria-hidden and out of the tab order, so the strip can wrap without a seam
   and a focused card can be centred with content on both sides. The loop moves scrollLeft, wraps by
   one set, and pauses while the pointer or the keyboard is inside the rail. Reduced motion and the
   page's motion switch leave the rails still; then they are ordinary sideways scrollers with only
   the accessible set. */

const root = document.querySelector('#people')
const rails = root ? [...root.querySelectorAll('.ppl-rail')] : []

if (rails.length) {
  const reduced = matchMedia('(prefers-reduced-motion: reduce)')
  const rows = rails.map((rail, index) => ({
    rail,
    track: rail.querySelector('.ppl-track'),
    base: rail.querySelector('.ppl-set'),
    direction: rail.dataset.dir === 'right' ? -1 : 1,
    speed: index === 0 ? 22 : 28,
    offset: 0,
    period: 0,
    before: false,
    after: 0,
    hovered: false,
    focused: false,
    placed: false,
  })).filter(row => row.base && row.track)

  let visible = true
  let last = 0

  const addCopy = (row, position) => {
    const copy = row.base.cloneNode(true)
    copy.setAttribute('aria-hidden', 'true')
    copy.querySelectorAll('a').forEach(link => { link.tabIndex = -1 })
    if (position === 'before') {
      row.track.insertBefore(copy, row.base)
      row.before = true
    } else {
      row.track.append(copy)
      row.after += 1
    }
  }

  /* A set must end before the window does or the wrap shows paper: one copy in front (so the first
     accessible card can sit in the clear), then enough behind to cover the window. */
  const measure = () => {
    for (const row of rows) {
      const width = row.base.getBoundingClientRect().width
      if (!width) continue
      row.period = width
      if (!row.before) addCopy(row, 'before')
      const needed = Math.ceil(row.rail.clientWidth / width)
      while (row.after < needed) addCopy(row, 'after')

      if (!row.placed) {
        row.placed = true
        const frozen = reduced.matches || document.documentElement.dataset.motion === 'off'
        row.offset = frozen ? 0 : width + (row.direction === 1 ? width * 0.25 : 0)
        row.rail.scrollLeft = row.offset
      }
    }
  }

  const still = () => reduced.matches || root.hasAttribute('data-paused') ||
    document.documentElement.dataset.motion === 'off'

  const tick = now => {
    if (document.documentElement.dataset.motion === 'off') return
    const delta = last ? Math.min(0.064, (now - last) / 1000) : 0
    last = now
    const frozen = still()

    if (visible) {
      for (const row of rows) {
        if (!row.period) continue
        if (frozen || row.hovered || row.focused) {
          row.offset = row.rail.scrollLeft
          continue
        }
        const max = Math.max(0, row.track.scrollWidth - row.rail.clientWidth)
        row.offset += row.direction * row.speed * delta
        if (row.offset < 0) row.offset += row.period
        else if (row.offset > max) row.offset -= row.period
        row.rail.scrollLeft = row.offset
      }
    }
    requestAnimationFrame(tick)
  }

  for (const row of rows) {
    row.rail.addEventListener('pointerenter', () => { row.hovered = true })
    row.rail.addEventListener('pointerleave', () => { row.hovered = false })
    row.rail.addEventListener('focusin', event => {
      row.focused = true
      const card = event.target.closest('.ppl-card')
      if (!card) return
      let keyboard = false
      try { keyboard = card.matches(':focus-visible') } catch { /* older engines: no centring */ }
      if (!keyboard) return
      /* a keyboard focus centres the real card, clear of the mask on both edges; the copies on
         either side keep the strip's own rhythm around it. A mouse click only pauses the rail: it
         must not move the card out from under the pointer before the click lands. */
      card.scrollIntoView({
        block: 'nearest',
        inline: 'center'
      })
      row.offset = row.rail.scrollLeft
    })
    row.rail.addEventListener('focusout', event => {
      if (!row.rail.contains(event.relatedTarget)) row.focused = false
    })
  }

  if ('IntersectionObserver' in window) {
    new IntersectionObserver(entries => { visible = entries[0].isIntersecting })
      .observe(root)
  }

  measure()
  if (document.fonts?.ready) document.fonts.ready.then(measure)
  addEventListener('resize', measure, { passive: true })
  reduced.addEventListener('change', () => {
    if (reduced.matches || document.documentElement.dataset.motion === 'off') {
      for (const row of rows) {
        row.offset = 0
        row.rail.scrollLeft = 0
      }
    }
  })

  requestAnimationFrame(tick)
}
