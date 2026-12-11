/* the category index lands row by row once it comes up the screen: each row rises a few pixels and
   settles 60ms behind the one above it, so the seven shelves read as a ladder instead of arriving as
   one block. Same two hooks as the privacy statement (10-revisions.css): is-reveal marks the list,
   is-in lands it; the stagger rides on --i. The CSS owns the move, this only decides when. */
const index = document.querySelector('#categories .cat-index')

if (index && !matchMedia('(prefers-reduced-motion: reduce)').matches &&
    document.documentElement.dataset.motion !== 'off') {
  const rows = [...index.children]
  rows.forEach((row, i) => row.style.setProperty('--i', i))
  index.classList.add('is-reveal')
  try {
    const io = new IntersectionObserver(entries => {
      if (!entries.some(entry => entry.isIntersecting)) return
      io.disconnect()
      index.classList.add('is-in')
    }, {
      threshold: 0.1,
      rootMargin: '0px 0px -10% 0px'
    })
    io.observe(index)
  } catch {
    index.classList.remove('is-reveal')
  }
}
