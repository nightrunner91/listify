/* The bento's six tiles each play a short demonstration, and only while the pointer is on the tile.
   A tile is drawn as the finished screen, and the first frame of its loop is the empty screen the
   demonstration starts from, so a tile at rest and a loop that has come round look the same.

   One tile is one clock. Every animation it owns is built with the same duration, so one pause()
   holds the picture exactly where it stands and play() carries on from that frame: leaving a tile
   never restarts it, and coming back never cuts in from the middle of a beat.

   Nothing is built on a touch screen or with motion off — 11-demos.css then keeps the finished
   screen, which is where every beat ends — and nothing moves until the pointer arrives. */

const root = document.documentElement
const still = matchMedia('(prefers-reduced-motion: reduce)')
const pointer = matchMedia('(hover: hover) and (pointer: fine)')

/* The far end of a beat: the value an element takes with `cls` on it. The class is a probe only, so
   a tile that never plays keeps the screen it was drawn with. */
const probe = (el, cls, prop) => {
  el.classList.add(cls)
  const value = getComputedStyle(el)[prop]
  el.classList.remove(cls)
  return value
}

/* One value across a list of [from, to] windows: on inside, off outside, a short cross-fade at each
   edge. A window that meets the start or the end of the loop keeps that value there, so offset 1 and
   offset 0 hold the same frame and the loop closes without a cut. */
const holds = (at, duration, ranges, prop, on, off, cross = 120) => {
  const keys = []
  for (const [from, to] of ranges) {
    if (from > 0) {
      keys.push({
        offset: at(from),
        [prop]: off 
      }, {
        offset: at(from + cross),
        [prop]: on 
      })
    } else {
      keys.push({
        offset: 0,
        [prop]: on 
      })
    }
    if (to < duration) {
      keys.push({
        offset: at(to - cross),
        [prop]: on 
      }, {
        offset: at(to),
        [prop]: off 
      })
    }
  }
  return keys.filter((key, i) => i === 0 || key.offset > keys[i - 1].offset)
}

/* A keyframe list is closed at both ends. A list that starts past offset 0 would otherwise take its
   first frame from the element's own style and slide into the first beat, and a list that stops
   short of the end would slide back out of the last one: the first frame is written at 0 and again
   at 1, so the tile rests on the frame the loop opens with and the loop joins without a cut. */
const close = (keys) => {
  const values = {}
  for (const [prop, value] of Object.entries(keys[0])) {
    if (prop !== 'offset' && prop !== 'easing') values[prop] = value
  }
  const all = [...keys]
  if (all[0].offset > 0) all.unshift({
    offset: 0,
    ...values 
  })
  if (all[all.length - 1].offset < 1) all.push({
    offset: 1,
    ...values 
  })
  return all.filter((key, i) => i === 0 || key.offset > all[i - 1].offset)
}

/* ---------------------------------------------------------------- the first tile: type, find */
const drawSearch = ({
  card, at, run, windows 
}) => {
  const typed = card.querySelector('.lf-typed')
  const suggest = card.querySelector('.lf-suggest')
  if (!typed || !suggest) return

  const names = [...typed.children]
  const results = [...suggest.children]
  if (!names.length) return

  /* one name per beat: the field types it, its result arrives, the field clears and the next name
     follows. The beat is fixed, so the loop keeps its length whatever the names are; the result
     shown is the one the typed name found. */
  const lead = 300
  const beat = 2700
  const beats = names.map((name, i) => {
    const chars = [...name.textContent.trim()].length || 1
    const start = lead + i * beat
    const typedAt = start + chars * 80
    const clear = typedAt + 1200
    return {
      chars,
      start,
      typedAt,
      clear,
      cleared: clear + chars * 60 
    }
  })

  /* the width is each word's own, so the last step lands on the last letter; the fonts can still be
     swapping when the page mounts, so the loop is measured once more when they settle */
  const width = name => name.offsetWidth
  const widths = () => names.map(width)
  const keys = list => beats.flatMap(({
    chars, start, typedAt, clear, cleared 
  }, i) => {
    const w = list[i] || 1
    return [
      {
        offset: at(start),
        width: '0px',
        easing: `steps(${chars}, end)` 
      },
      {
        offset: at(typedAt),
        width: `${w}px` 
      },
      {
        offset: at(clear),
        width: `${w}px`,
        easing: `steps(${chars}, end)` 
      },
      {
        offset: at(cleared),
        width: '0px' 
      },
    ]
  })
  const measured = widths()
  const typing = run(typed, keys(measured))

  run(suggest, beats.flatMap(({
    typedAt, clear 
  }) => [
    {
      offset: at(typedAt + 50),
      opacity: 0,
      transform: 'translateY(-4px) scale(.985)' 
    },
    {
      offset: at(typedAt + 180),
      opacity: 1,
      transform: 'none' 
    },
    {
      offset: at(clear - 40),
      opacity: 1,
      transform: 'none' 
    },
    {
      offset: at(clear + 90),
      opacity: 0,
      transform: 'translateY(-4px) scale(.985)' 
    },
  ]))

  beats.forEach((b, i) => {
    const item = results[i]
    if (item) run(item, windows([[b.typedAt + 50, b.clear + 90]], 'opacity', 1, 0, 120))
    /* the name itself changes while the field is closed, so no two names are ever on the page at once */
    const name = names[i]
    if (name) run(name, windows([[b.start, b.cleared]], 'opacity', 1, 0, 1))
  })

  document.fonts?.ready.then(() => {
    if (!typing) return
    const natural = widths()
    if (natural.some((w, i) => Math.abs(w - measured[i]) > 1)) {
      typing.effect.setKeyframes(keys(natural))
    }
  })
}

/* ---------------------------------------------------------------- the second tile: status */
const drawStatus = ({
  card, at, run, windows, duration 
}) => {
  const chip = card.querySelector('.lf-status--cycle')
  const pop = card.querySelector('.lf-pop')
  if (!chip || !pop) return

  const labels = [...chip.children]
  const items = [...pop.querySelectorAll('.lf-pop__item')]
  const current = pop.querySelector('.lf-pop__item.is-on')
  const rest = items.find(item => item !== current)
  if (!current || !rest) return

  /* the menu is held open long enough to read, the highlight travels to the choice and the row takes
     it; each beat is 2.3 times the old 1.1s, so the pointer's path can be followed rather than
     guessed */
  const open = 500
  const beat = 2500
  const order = [1, 2, 3, 4, 0]
  const rise = order.map((_, i) => open + i * beat)
  const picked = order.map((_, i) => rise[i] + 1400)
  const shut = order.map((_, i) => rise[i] + 1950)

  /* the label changes when a choice is picked and holds until the next one; the last beat returns to
     the first status, so the loop ends on the label it started with */
  labels.forEach((label, j) => {
    const ranges = []
    if (j === 0) ranges.push([0, picked[0]])
    order.forEach((choice, i) => {
      if (choice === j) ranges.push([picked[i], picked[i + 1] ?? duration])
    })
    run(label, windows(ranges, 'opacity', 1, 0, 150))
  })

  /* the menu opens under the row's chip, takes the pointer's choice and closes again */
  const keys = []
  rise.forEach((from, i) => {
    keys.push(
      {
        offset: at(from),
        opacity: 0,
        transform: 'translateY(-5px) scale(.985)' 
      },
      {
        offset: at(from + 180),
        opacity: 1,
        transform: 'none' 
      },
      {
        offset: at(shut[i]),
        opacity: 1,
        transform: 'none' 
      },
      {
        offset: at(shut[i] + 200),
        opacity: 0,
        transform: 'translateY(-5px) scale(.985)' 
      },
    )
  })
  run(pop, keys)

  /* the highlight sits on the current status while the menu is read, moves to the next one and waits
     there before the row's chip answers the pick with a press */
  const lit = items.map(() => [])
  rise.forEach((from, i) => {
    const before = i === 0 ? 0 : order[i - 1]
    if (before !== order[i]) lit[before].push([from, from + 1000])
    lit[order[i]].push([from + 1000, shut[i]])
  })
  const bgOn = getComputedStyle(current).backgroundColor
  const bgOff = getComputedStyle(rest).backgroundColor
  const inkOn = getComputedStyle(current).color
  const inkOff = getComputedStyle(rest).color
  items.forEach((item, j) => {
    run(item, windows(lit[j], 'backgroundColor', bgOn, bgOff, 100))
    run(item, windows(lit[j], 'color', inkOn, inkOff, 100))
  })

  run(chip, picked.flatMap(t => [
    {
      offset: at(t - 110),
      transform: 'scale(1)' 
    },
    {
      offset: at(t - 40),
      transform: 'scale(.965)' 
    },
    {
      offset: at(t + 90),
      transform: 'scale(1)' 
    },
  ]))
}

/* ---------------------------------------------------------------- the third tile: export */
const drawExport = ({
  card, at, run, windows 
}) => {
  const ticks = [...card.querySelectorAll('.lf-check')]
  if (!ticks.length) return

  const boxes = ticks.map(tick => tick.querySelector('.lf-check__box'))
  const marks = boxes.map(box => box.querySelector('svg'))
  const formats = [...card.querySelectorAll('.lf-format span')]

  const offFill = probe(boxes[0], 'is-off', 'backgroundColor')
  const offRing = probe(boxes[0], 'is-off', 'boxShadow')
  const onFill = getComputedStyle(boxes[0]).backgroundColor
  const onRing = getComputedStyle(boxes[0]).boxShadow

  /* the list is ticked from the top down, one row after another, and cleared the same way once the
     format has been chosen */
  boxes.forEach((box, i) => {
    const tick = 300 + i * 220
    const clear = 4200 + i * 110
    run(box, [
      {
        offset: at(tick),
        backgroundColor: offFill,
        boxShadow: offRing,
        transform: 'scale(1)' 
      },
      {
        offset: at(tick + 60),
        transform: 'scale(.86)' 
      },
      {
        offset: at(tick + 150),
        backgroundColor: onFill,
        boxShadow: onRing,
        transform: 'scale(1.1)' 
      },
      {
        offset: at(tick + 240),
        backgroundColor: onFill,
        boxShadow: onRing,
        transform: 'scale(1)' 
      },
      {
        offset: at(clear),
        backgroundColor: onFill,
        boxShadow: onRing,
        transform: 'scale(1)' 
      },
      {
        offset: at(clear + 140),
        backgroundColor: offFill,
        boxShadow: offRing,
        transform: 'scale(1)' 
      },
    ])
    run(marks[i], [
      {
        offset: at(tick),
        opacity: 0,
        transform: 'scale(.6)' 
      },
      {
        offset: at(tick + 150),
        opacity: 1,
        transform: 'scale(1)' 
      },
      {
        offset: at(clear),
        opacity: 1 
      },
      {
        offset: at(clear + 120),
        opacity: 0 
      },
    ])
  })

  const [json, csv] = formats
  if (!json || !csv) return
  const formatOff = {
    fill: getComputedStyle(json).backgroundColor,
    ink: getComputedStyle(json).color,
  }
  const formatOn = {
    fill: probe(json, 'is-on', 'backgroundColor'),
    ink: probe(json, 'is-on', 'color'),
  }
  const chosen = [[2700, 3760], [3760, 4900]]
  formats.forEach((format, i) => {
    if (!chosen[i]) return
    run(format, windows([chosen[i]], 'backgroundColor', formatOn.fill, formatOff.fill))
    run(format, windows([chosen[i]], 'color', formatOn.ink, formatOff.ink))
  })
}

/* ---------------------------------------------------------------- the fourth tile: custom lists */
const drawLists = ({
  card, run, windows
}) => {
  const rows = [...card.querySelectorAll('.lf-crow')]
  if (!rows.length) return

  const edge = getComputedStyle(rows[0]).backgroundColor
  const lit = probe(rows[0], 'is-hover', 'backgroundColor')
  rows.forEach((row, i) => {
    const from = 320 + i * 380
    run(row, windows([[from, from + 360]], 'backgroundColor', lit, edge, 110))
  })
}

/* ---------------------------------------------------------------- the fifth tile: progress */
const drawEpisode = ({
  card, at, run, windows, duration 
}) => {
  const rows = [...card.querySelectorAll('.lf-row')]
  if (!rows.length) return

  /* the pointer goes down the list: each row's plus is held, the counter takes one step while it is
     held, and the plus fades back out. The digit itself does not move: the next one simply replaces
     the current one in the same cell. */
  const lead = 300
  const beat = 700
  rows.forEach((row, i) => {
    const plus = row.querySelector('.lf-se__plus')
    const numbers = [...row.querySelectorAll('.lf-se__num > span')]
    if (!plus) return

    const from = lead + i * beat
    const hit = from + 380
    const offFill = getComputedStyle(plus).backgroundColor
    const offInk = getComputedStyle(plus).color
    const onFill = probe(plus, 'is-hover', 'backgroundColor')
    const onInk = probe(plus, 'is-hover', 'color')
    run(plus, windows([[from, from + 620]], 'backgroundColor', onFill, offFill, 110))
    run(plus, windows([[from, from + 620]], 'color', onInk, offInk, 110))

    numbers.forEach((number, j) => {
      const on = j === 0 ? 1 : 0
      run(number, [
        {
          offset: 0,
          opacity: on 
        },
        {
          offset: at(hit),
          opacity: on 
        },
        {
          offset: at(hit + 1),
          opacity: 1 - on 
        },
        {
          offset: 1,
          opacity: 1 - on 
        },
      ])
    })
  })

  /* the rating moves down, back up and settles: the stars fill from the left, each at its own beat */
  const row = rows[0]
  const stars = [...row.querySelectorAll('.lf-star')]
  if (!stars.length) return
  const rating = [[3500, 2], [4100, 4], [4700, 3], [5300, 5], [5900, 4]]
  const bounds = [0, ...rating.map(([t]) => t), duration]
  const count = t => rating.reduce((stars, [from, value]) => (t >= from ? value : stars), 4)
  const onFill = getComputedStyle(stars[0]).fill
  const offFill = getComputedStyle(stars[stars.length - 1]).fill

  stars.forEach((star, i) => {
    const ranges = []
    for (let b = 0; b < bounds.length - 1; b++) {
      if (count(bounds[b]) < i + 1) continue
      const last = ranges[ranges.length - 1]
      if (last && last[1] === bounds[b]) last[1] = bounds[b + 1]
      else ranges.push([bounds[b], bounds[b + 1]])
    }
    if (ranges.length) run(star, windows(ranges, 'fill', onFill, offFill, 90))
  })
}

/* ---------------------------------------------------------------- the sixth tile: share */
const drawShare = ({
  card, at, run, windows 
}) => {
  const typed = card.querySelector('.lf-handle .lf-typed')
  const save = card.querySelector('.lf-save')
  const track = card.querySelector('.lf-switch')
  if (!typed || !track) return

  const knob = track.querySelector('i')
  const link = card.querySelector('.lf-link')
  const chars = [...typed.textContent.trim()].length || 1
  const typeEnd = 400 + chars * 160
  const cleared = 3900
  const clearedEnd = cleared + chars * 170

  const width = () => typed.scrollWidth
  const keys = w => [
    {
      offset: at(0),
      width: '0px',
      easing: `steps(${chars}, end)` 
    },
    {
      offset: at(typeEnd),
      width: `${w}px` 
    },
    {
      offset: at(cleared),
      width: `${w}px`,
      easing: `steps(${chars}, end)` 
    },
    {
      offset: at(clearedEnd),
      width: '0px' 
    },
  ]
  const measured = width()
  const typing = run(typed, keys(measured))

  if (save) {
    run(save, [
      {
        offset: at(1500),
        transform: 'scale(1)',
        filter: 'none' 
      },
      {
        offset: at(1570),
        transform: 'scale(.94)',
        filter: 'brightness(.92)' 
      },
      {
        offset: at(1720),
        transform: 'scale(1)',
        filter: 'none' 
      },
    ])
  }

  /* the handle is held, the switch turns the profile public, then private again, and the handle is
     cleared — which is the screen the loop opens on */
  const offTrack = probe(track, 'is-off', 'backgroundColor')
  const onTrack = getComputedStyle(track).backgroundColor
  run(track, [
    {
      offset: at(2050),
      backgroundColor: offTrack 
    },
    {
      offset: at(2280),
      backgroundColor: onTrack 
    },
    {
      offset: at(3550),
      backgroundColor: onTrack 
    },
    {
      offset: at(3780),
      backgroundColor: offTrack 
    },
  ])
  if (knob) {
    run(knob, [
      {
        offset: at(2050),
        translate: '-16px 0' 
      },
      {
        offset: at(2280),
        translate: '0 0' 
      },
      {
        offset: at(3550),
        translate: '0 0' 
      },
      {
        offset: at(3780),
        translate: '-16px 0' 
      },
    ])
  }
  if (link) {
    run(link, [
      {
        offset: at(2200),
        opacity: 0,
        translate: '0 3px' 
      },
      {
        offset: at(2360),
        opacity: 1,
        translate: '0 0' 
      },
      {
        offset: at(3550),
        opacity: 1,
        translate: '0 0' 
      },
      {
        offset: at(3700),
        opacity: 0,
        translate: '0 3px' 
      },
    ])
  }
  const hint = [...card.querySelectorAll('.lf-share__hint > span')]
  if (hint.length === 2) {
    run(hint[0], windows([[2050, 3780]], 'opacity', 1, 0))
    run(hint[1], windows([[2050, 3780]], 'opacity', 0, 1))
  }

  document.fonts?.ready.then(() => {
    const natural = width()
    if (!typing || !natural || Math.abs(natural - measured) < 1) return
    typing.effect.setKeyframes(keys(natural))
  })
}

const demos = {
  search: [8400, drawSearch],
  status: [13000, drawStatus],
  export: [6200, drawExport],
  lists: [4800, drawLists],
  episode: [6400, drawEpisode],
  share: [6200, drawShare],
}

if (pointer.matches && !still.matches && root.dataset.motion !== 'off') {
  /* One tile's clock, built against the palette as it stands. The colours a beat fades between are
     read from the page when it is built, so the build is a function of the theme (see themechange). */
  const build = (card) => {
    const demo = demos[card.dataset.demo]
    if (!demo) return null

    const [duration, draw] = demo
    const at = ms => Math.min(1, Math.max(0, ms / duration))
    const timeline = []
    const run = (el, keys) => {
      if (!el || !keys.length) return null
      const animation = el.animate(close(keys), {
        duration,
        iterations: Infinity,
        fill: 'both' 
      })
      timeline.push(animation)
      return animation
    }
    const windows = (ranges, prop, on, off, cross) => holds(at, duration, ranges, prop, on, off, cross)

    draw({
      card,
      at,
      run,
      windows 
    })

    /* the tile rests on its first frame until the pointer arrives; from then on the clock only ever
       pauses, so a tile left and entered again carries on rather than starting over */
    timeline.forEach(animation => {
      animation.pause()
      animation.currentTime = 0
    })
    return {
      timeline,
      playing: false 
    }
  }

  const tiles = new Map()

  for (const card of document.querySelectorAll('#features .bento > [data-demo]')) {
    const tile = build(card)
    if (!tile) continue
    tiles.set(card, tile)
    card.addEventListener('pointerenter', () => {
      const current = tiles.get(card)
      current.playing = true
      current.timeline.forEach(animation => animation.play())
    })
    card.addEventListener('pointerleave', () => {
      const current = tiles.get(card)
      current.playing = false
      current.timeline.forEach(animation => animation.pause())
    })
  }

  /* The theme flips the palette under keyframes that already hold the old one: the status menu's
     labels kept the dark theme's white ink on the light menu and vanished, leaving only the one
     choice the loop never animates. The palette moved, the beat and the pointer did not, so every
     tile is built again against the palette as it stands and handed the frame it was holding. */
  root.addEventListener('themechange', () => {
    for (const [card, tile] of tiles) {
      const held = tile.timeline[0]?.currentTime || 0
      tile.timeline.forEach(animation => animation.cancel())
      const fresh = build(card)
      if (!fresh) {
        tiles.delete(card)
        continue
      }
      tiles.set(card, fresh)
      fresh.playing = tile.playing
      fresh.timeline.forEach(animation => {
        animation.currentTime = held
        if (tile.playing) animation.play()
      })
    }
  })
}
