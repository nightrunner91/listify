<template>
  <div
    ref="root"
    class="mcp-flow"
    :class="{
      'is-idle': !inView,
      'has-active': active !== null,
    }"
    role="group"
    :aria-label="t('landing.mcp.flowLabel')"
  >
    <svg
      class="mcp-flow__wires"
      aria-hidden="true"
      :viewBox="`0 0 ${box.w} ${box.h}`"
      preserveAspectRatio="none"
    >
      <g
        v-for="wire in wires"
        :key="wire.id"
        class="mcp-wire"
        :class="[`mcp-wire--${wire.kind}`, { 'is-on': active === wire.id }]"
        :style="{ '--w': wire.colour }"
      >
        <path class="mcp-wire__base" :d="wire.d" />
        <path
          class="mcp-wire__pulse"
          :d="wire.d"
          pathLength="1"
          :style="{ animationDuration: wire.duration, animationDelay: wire.delay }"
        />
        <path
          v-if="wire.write"
          class="mcp-wire__pulse mcp-wire__pulse--write"
          :d="wire.d"
          pathLength="1"
          :style="{
            animationDuration: wire.write.duration,
            animationDelay: wire.write.delay,
          }"
        />
      </g>
    </svg>

    <div class="mcp-cluster mcp-cluster--sources">
      <span class="mcp-cluster__label">{{ t('landing.mcp.sourcesLabel') }}</span>
      <ul class="mcp-chips">
        <li
          v-for="source in mcpSources"
          :key="source.id"
        >
          <span
            class="mcp-chip mcp-chip--source"
            :class="{ 'is-active': active === `source:${source.id}` }"
            :data-source="source.id"
            :style="{ '--c': source.colour }"
            @pointerenter="enter(`source:${source.id}`, $event)"
            @pointerleave="leave"
          >
            <img
              :src="source.logo"
              alt=""
              width="24"
              height="24"
              loading="lazy"
              decoding="async"
            >
            <span class="mcp-chip__name">{{ source.name }}</span>
          </span>
        </li>
      </ul>
    </div>

    <div ref="hubEl" class="mcp-hub">
      <div class="mcp-hub__head">
        <ly-brand-logo
          class="mcp-hub__logo"
          inverse
          alt=""
        />
      </div>
      <ul class="mcp-hub__rows">
        <li
          v-for="row in mcpHubRows"
          :key="row.title"
          :style="{ '--c': row.colour }"
        >
          <i aria-hidden="true" />
          <span class="mcp-hub__title">{{ row.title }}</span>
          <span class="mcp-hub__cat">{{ t(row.key) }}</span>
        </li>
      </ul>
    </div>

    <div ref="gatewayEl" class="mcp-gateway">
      <span class="mcp-gateway__title">{{ t('landing.mcp.gatewayTitle') }}</span>
      <code class="mcp-gateway__endpoint">{{ t('landing.mcp.gatewayEndpoint') }}</code>
      <span class="mcp-gateway__tags">
        <span>{{ t('landing.mcp.gatewayAuth') }}</span>
        <span class="mcp-gateway__flow">
          <i class="mcp-gateway__dot mcp-gateway__dot--read" aria-hidden="true" />
          {{ t('landing.mcp.gatewayRead') }}
        </span>
        <span class="mcp-gateway__flow">
          <i class="mcp-gateway__dot mcp-gateway__dot--write" aria-hidden="true" />
          {{ t('landing.mcp.gatewayWrite') }}
        </span>
      </span>
    </div>

    <div class="mcp-cluster mcp-cluster--clients">
      <span class="mcp-cluster__label">{{ t('landing.mcp.clientsLabel') }}</span>
      <ul class="mcp-chips">
        <li
          v-for="client in mcpClients"
          :key="client.id"
        >
          <span
            class="mcp-chip mcp-chip--client"
            :class="{ 'is-active': active === `client:${client.id}` }"
            :data-client="client.id"
            @pointerenter="enter(`client:${client.id}`, $event)"
            @pointerleave="leave"
          >
            <img
              :src="client.logo"
              alt=""
              width="24"
              height="24"
              loading="lazy"
              decoding="async"
            >
            <span class="mcp-chip__name">{{ client.name }}</span>
          </span>
        </li>
      </ul>
    </div>
  </div>
</template>

<script setup>
import {
  nextTick, onBeforeUnmount, onMounted, ref 
} from 'vue'
import { useI18n } from 'vue-i18n'
import LyBrandLogo from '@/components/base/ly-logo/LyBrandLogo.vue'
import {
  mcpClients, mcpHubRows, mcpSources 
} from '../data/mcp.js'

/* The connection map: scattered services on the left, one Listify card, the MCP gateway and the
   agents on the right (top to bottom below 1280px). The wires are one SVG laid over the DOM; their
   endpoints are measured from the real nodes, so they always meet the cards at any width or font.

   Every wire is a faint base path plus a short dash that travels along it (`pathLength="1"`).
   Read pulses run from the services through Listify and the gateway to the agents. Writes return
   only as far back as the Listify collection: dimmer warm double dots travel from each agent into
   the gateway and then from the gateway into the hub. Sources stay one-way. Pointing at an agent chip
   lights both directions on its wire and dims the rest. The flow only runs while the section is
   near the viewport; reduced motion keeps the static lines. */

const { t } = useI18n()

const root = ref(null)
const hubEl = ref(null)
const gatewayEl = ref(null)
const wires = ref([])
const box = ref({
  w: 0,
  h: 0 
})
const active = ref(null)
const inView = ref(false)

const sourceColour = new Map(mcpSources.map(source => [source.id, source.colour]))

let frame = 0
let resizeObserver = null
let intersectionObserver = null

const round = value => Math.round(value * 10) / 10

const hCurve = (x1, y1, x2, y2) => {
  const dx = Math.max(24, Math.abs(x2 - x1)) * 0.52
  const s = x2 >= x1 ? 1 : -1
  return `M${round(x1)} ${round(y1)} C${round(x1 + dx * s)} ${round(y1)} ${round(x2 - dx * s)} ${round(y2)} ${round(x2)} ${round(y2)}`
}

/* the far column leaves its tile horizontally through the gap between two near tiles,
   then bends toward the hub once it is clear of the near column */
const hLane = (x1, y1, xTurn, x2, y2) => {
  const dx = Math.max(20, Math.abs(x2 - xTurn) * 0.5)
  return `M${round(x1)} ${round(y1)} H${round(xTurn)} C${round(xTurn + dx)} ${round(y1)} ${round(x2 - dx)} ${round(y2)} ${round(x2)} ${round(y2)}`
}

/* the gateway fans out before the near column, then each far agent is entered on a level lane */
const hApproach = (x1, y1, xTurn, y2, xEnd) => {
  const dx = Math.max(16, Math.abs(xTurn - x1) * 0.5)
  return `M${round(x1)} ${round(y1)} C${round(x1 + dx)} ${round(y1)} ${round(xTurn - dx)} ${round(y2)} ${round(xTurn)} ${round(y2)} L${round(xEnd)} ${round(y2)}`
}

const vCurve = (x1, y1, x2, y2) => {
  const dy = Math.max(22, Math.abs(y2 - y1)) * 0.52
  const s = y2 >= y1 ? 1 : -1
  return `M${round(x1)} ${round(y1)} C${round(x1)} ${round(y1 + dy * s)} ${round(x2)} ${round(y2 - dy * s)} ${round(x2)} ${round(y2)}`
}

const measure = () => {
  const el = root.value
  const hub = hubEl.value
  const gate = gatewayEl.value
  if (!el || !hub || !gate) return

  const frameRect = el.getBoundingClientRect()
  if (!frameRect.width || !frameRect.height) return
  box.value = {
    w: round(frameRect.width),
    h: round(frameRect.height),
  }

  const rel = node => {
    const r = node.getBoundingClientRect()
    return {
      l: r.left - frameRect.left,
      r: r.right - frameRect.left,
      t: r.top - frameRect.top,
      b: r.bottom - frameRect.top,
      cx: (r.left + r.right) / 2 - frameRect.left,
      cy: (r.top + r.bottom) / 2 - frameRect.top,
      w: r.width,
      h: r.height,
    }
  }

  const sourcesEl = el.querySelector('.mcp-cluster--sources')
  const clientsEl = el.querySelector('.mcp-cluster--clients')
  if (!sourcesEl || !clientsEl) return
  const sourceNodes = Array.from(el.querySelectorAll('[data-source]'))
  const clientNodes = Array.from(el.querySelectorAll('[data-client]'))
  if (!sourceNodes.length || !clientNodes.length) return

  const sourceCluster = rel(sourcesEl)
  const clientCluster = rel(clientsEl)
  const hubR = rel(hub)
  const gateR = rel(gate)
  const horizontal = hubR.l >= sourceCluster.r - 8
  const next = []

  const sourceRects = sourceNodes.map(rel)
  const clientRects = clientNodes.map(rel)

  const span = (values, pick) => {
    const all = values.map(pick)
    return {
      min: Math.min(...all),
      max: Math.max(...all),
    }
  }

  const place = (value, {
    min, max 
  }) => (max - min < 1 ? 0.5 : (value - min) / (max - min))

  const sourceX = span(sourceRects, r => r.cx)
  const sourceY = span(sourceRects, r => r.cy)
  const clientX = span(clientRects, r => r.cx)
  const clientY = span(clientRects, r => r.cy)

  const sourceTurn = sourceCluster.r + 4
  sourceRects.forEach((s, i) => {
    const node = sourceNodes[i]
    const id = node.dataset.source
    const targetY = hubR.cy + (place(s.cy, sourceY) - 0.5) * hubR.h * 0.56
    const d = horizontal
      ? (i % 2 === 0
        ? hLane(s.r + 1, s.cy, sourceTurn, hubR.l - 1, targetY)
        : hCurve(s.r + 1, s.cy, hubR.l - 1, targetY))
      : vCurve(
        s.cx,
        s.b + 1,
        hubR.cx + (place(s.cx, sourceX) - 0.5) * hubR.w * 0.96,
        hubR.t - 1,
      )
    next.push({
      id: `source:${id}`,
      kind: 'source',
      colour: sourceColour.get(id) ?? 'var(--accent)',
      d,
      duration: '2.8s',
      delay: `${round(-(i / sourceRects.length) * 2.8)}s`,
    })
  })

  const trunk = horizontal
    ? `M${round(hubR.r)} ${round(hubR.cy)} L${round(gateR.l)} ${round(gateR.cy)}`
    : `M${round(hubR.cx)} ${round(hubR.b)} L${round(gateR.cx)} ${round(gateR.t)}`
  next.push({
    id: 'trunk',
    kind: 'trunk',
    colour: 'var(--accent)',
    d: trunk,
    duration: '1.5s',
    delay: '-0.4s',
    write: {
      duration: '1.7s',
      delay: '-0.5s',
    },
  })

  const clientTurn = clientCluster.l - 4
  clientRects.forEach((c, i) => {
    const node = clientNodes[i]
    const id = node.dataset.client
    const startY = gateR.cy + (place(c.cy, clientY) - 0.5) * gateR.h * 0.36
    const d = horizontal
      ? (i % 2 === 1
        ? hApproach(gateR.r + 1, startY, clientTurn, c.cy, c.l - 1)
        : hCurve(gateR.r + 1, startY, c.l - 1, c.cy))
      : vCurve(
        gateR.cx + (place(c.cx, clientX) - 0.5) * gateR.w * 0.5,
        gateR.b + 1,
        c.cx,
        c.t - 1,
      )
    const writeDuration = 3 + (i % 3) * 0.2
    next.push({
      id: `client:${id}`,
      kind: 'client',
      colour: 'var(--accent)',
      d,
      duration: '3s',
      delay: `${round(-(i / clientRects.length) * 3)}s`,
      write: {
        duration: `${round(writeDuration)}s`,
        delay: `${round(-((i + 0.5) / clientRects.length) * writeDuration)}s`,
      },
    })
  })

  wires.value = next
}

const schedule = () => {
  if (frame) return
  frame = requestAnimationFrame(() => {
    frame = 0
    measure()
  })
}

const enter = (id, event) => {
  if (event?.pointerType && event.pointerType !== 'mouse') return
  active.value = id
}

const leave = () => {
  active.value = null
}

onMounted(async () => {
  await nextTick()
  measure()

  if (typeof ResizeObserver !== 'undefined') {
    resizeObserver = new ResizeObserver(schedule)
    if (root.value) {
      resizeObserver.observe(root.value)
      root.value
        .querySelectorAll('.mcp-chip, .mcp-hub, .mcp-gateway')
        .forEach(node => resizeObserver.observe(node))
    }
  }
  window.addEventListener('resize', schedule, {passive: true})
  document.fonts?.ready.then(schedule).catch(() => {})

  if (typeof IntersectionObserver !== 'undefined' && root.value) {
    intersectionObserver = new IntersectionObserver((entries) => {
      inView.value = entries[0].isIntersecting
    }, {rootMargin: '120px 0px'})
    intersectionObserver.observe(root.value)
  } else {
    inView.value = true
  }
})

onBeforeUnmount(() => {
  if (frame) cancelAnimationFrame(frame)
  resizeObserver?.disconnect()
  intersectionObserver?.disconnect()
  window.removeEventListener('resize', schedule)
})
</script>
