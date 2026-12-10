/* One frame for every scroll effect: all reads first, then all writes (plans/003). Every module
   registers through `onFrame`, so the page still runs a single requestAnimationFrame for the lot
   instead of one listener per effect. */

const reads = []
const writes = []
let queued = false

const runFrame = () => {
  queued = false
  for (const read of reads) read()
  for (const write of writes) write()
}

/** Queue one shared frame. Scroll and resize already do it; an effect may ask for one too. */
export const requestFrame = () => {
  if (queued) return
  queued = true
  requestAnimationFrame(runFrame)
}

/** Register a read (layout), a write (style/class), or both. Order of registration is the order. */
export const onFrame = (read, write) => {
  if (read) reads.push(read)
  if (write) writes.push(write)
}

addEventListener('scroll', requestFrame, { passive: true })
addEventListener('resize', requestFrame, { passive: true })
