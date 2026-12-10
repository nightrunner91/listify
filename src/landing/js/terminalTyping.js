import { onFrame } from './scrollFrame.js'

/* the source terminal types its quick start once, when it comes into view */
const term = document.querySelector('#source .lf-term')
const body = term?.querySelector('.lf-term__body')

if (body && document.documentElement.dataset.motion !== 'off' &&
    !matchMedia('(prefers-reduced-motion: reduce)').matches) {
  const lines = [...body.querySelectorAll(':scope > p')]
  const specs = lines.map(p => {
    const node = [...p.childNodes].find(n => n.nodeType === 3 && n.data.trim()) ||
      [...p.querySelectorAll('span')].map(s => s.firstChild).find(n => n && n.nodeType === 3)
    return {
      p,
      node,
      text: node ? node.data : '',
      kind: p.matches('.ok, .dim') ? 'out' : p.querySelector('.cm') ? 'note' : 'cmd',
      height: p.getBoundingClientRect().height,
    }
  }).filter(s => s.text && s.node)

  if (specs.length) {
    // every line keeps its height while it is hidden and typed, so the stage never changes shape
    specs.forEach(s => {
      s.p.style.minHeight = `${s.height}px`
      s.p.style.visibility = 'hidden'
    })
    const caret = document.createElement('span')
    caret.className = 'lf-term__caret'
    caret.setAttribute('aria-hidden', 'true')

    let started = false
    const wait = ms => new Promise(resolve => setTimeout(resolve, ms))
    const type = (spec, cps) => new Promise(resolve => {
      spec.p.style.visibility = ''
      spec.node.data = ''
      spec.p.append(caret)
      const startedAt = performance.now()
      const text = spec.text
      const step = now => {
        const shown = Math.min(text.length, Math.round((now - startedAt) / 1000 * cps))
        if (spec.node.data.length !== shown) spec.node.data = text.slice(0, shown)
        if (shown < text.length) { requestAnimationFrame(step); return }
        caret.remove()
        resolve()
      }
      requestAnimationFrame(step)
    })
    const run = async () => {
      if (started) return
      started = true
      for (const spec of specs) {
        if (spec.kind === 'out') {
          await wait(140)
          spec.p.style.visibility = ''
        } else {
          await wait(spec.kind === 'note' ? 140 : 90)
          await type(spec, spec.kind === 'note' ? 210 : 160)
        }
      }
    }

    const io = new IntersectionObserver(entries => {
      if (!entries.some(entry => entry.isIntersecting)) return
      io.disconnect()
      run()
    }, {
      threshold: 0.2,
      rootMargin: '0px 0px -8% 0px' 
    })
    io.observe(term)
    if (term.getBoundingClientRect().top < innerHeight * .92) run()
    // a printed page never waits for the typing: every line stands
    addEventListener('beforeprint', () => { specs.forEach(s => { s.p.style.visibility = '' }) })
    // the observer never reports, or a fast scroll past it: the typing starts on the first frame
    // that brings the terminal up the screen (the shared scroll loop, scrollFrame.js: the frame queues)
    onFrame(() => {
      if (started) return
      if (term.getBoundingClientRect().top < innerHeight * .92) { io.disconnect(); run() }
    })
  }
}
