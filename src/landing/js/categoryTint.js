/* a category pill lays its hue under the opening screen while the pointer rests on it; the colour
   comes from the pill's own --c, so the wash and the pill's hover border always agree. The same
   hover keeps that category's dot lit and greys the other six in the key above the headline. */
if (matchMedia('(hover: hover)').matches) {
  const hero = document.querySelector('.hero--intro')
  const lead = document.querySelector('.hero__lead--cats')
  const strip = document.querySelector('.hero--intro .cat-strip')
  if (hero && lead) {
    const dots = strip ? [...strip.querySelectorAll('i')] : []
    const clear = () => {
      hero.classList.remove('is-cat-tint')
      strip?.classList.remove('is-picking')
      dots.forEach(dot => dot.classList.remove('is-lit'))
    }
    lead.addEventListener('pointerover', event => {
      const pill = event.target.closest?.('.cat-pill')
      if (!pill) return
      const hue = pill.style.getPropertyValue('--c').trim()
      if (!hue) return
      hero.style.setProperty('--cat-tint', hue)
      hero.classList.add('is-cat-tint')
      if (!strip) return
      strip.classList.add('is-picking')
      dots.forEach(dot => dot.classList.toggle('is-lit', dot.style.getPropertyValue('--c').trim() === hue))
    })
    lead.addEventListener('pointerout', event => {
      if (!event.target.closest?.('.cat-pill')) return
      const to = event.relatedTarget
      if (to instanceof Element && to.closest('.cat-pill')) return
      clear()
    })
    lead.addEventListener('pointerleave', clear)
  }
}
