/* the privacy statement builds itself word by word once it comes up the screen: a short rise and a
   blur that settles, not a letter-by-letter scrub tied to the scrollbar */
const type = document.querySelector('#privacy .mo-la__type')

if (type && !matchMedia('(prefers-reduced-motion: reduce)').matches &&
    document.documentElement.dataset.motion !== 'off') {
  let index = 0
  const wrap = node => {
    if (node.nodeType === 3) {
      const frag = document.createDocumentFragment()
      node.data.split(/(\s+)/).forEach(part => {
        if (!part) return
        if (/^\s+$/.test(part)) { frag.append(part); return }
        const word = document.createElement('span')
        word.className = 'mo-wd'
        word.style.setProperty('--i', index++)
        word.textContent = part
        frag.append(word)
      })
      node.replaceWith(frag)
    } else if (node.nodeType === 1) {
      [...node.childNodes].forEach(wrap)
    }
  }
  type.classList.add('is-reveal')
  const nodes = [...type.childNodes]
  nodes.forEach(wrap)
  if (!index) {
    type.classList.remove('is-reveal')
  } else {
    const show = () => type.classList.add('is-in')
    try {
      const io = new IntersectionObserver(entries => {
        if (!entries.some(entry => entry.isIntersecting)) return
        io.disconnect()
        show()
      }, {
        threshold: 0.2,
        rootMargin: '0px 0px -10% 0px' 
      })
      io.observe(type)
    } catch {
      type.classList.remove('is-reveal')
    }
  }
}
