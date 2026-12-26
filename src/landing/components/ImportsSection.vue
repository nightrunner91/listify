<template>
  <section id="imports" class="section imports" aria-labelledby="imports-h">
    <div class="wrap">
      <div class="section-head imports__head">
        <h2 id="imports-h">
          {{ t('landing.imports.title') }} <span class="muted">{{ t('landing.imports.titleMuted') }}</span>
        </h2>
        <p>{{ t('landing.imports.lead') }}</p>
      </div>

      <div class="imports__desk">
        <div
          class="imports__sources"
          role="group"
          :aria-label="t('landing.imports.sourcesLabel')"
        >
          <div
            v-for="group in importGroups"
            :key="group.slug"
            class="imp-group"
            :style="{ '--c': group.colour }"
          >
            <div class="imp-group__label">
              <span class="imp-group__ic" aria-hidden="true">
                <svg viewBox="0 0 256 256"><use :href="'#' + group.icon" /></svg>
              </span>
              <span class="imp-group__name">{{ t(group.key) }}</span>
            </div>
            <div class="imp-group__chips">
              <button
                v-for="source in group.sources"
                :key="source.id"
                class="imp-chip"
                :class="{ 'is-active': source.id === activeId }"
                :style="{ '--c': source.colour }"
                type="button"
                :aria-pressed="source.id === activeId"
                @click="select(source.id)"
                @pointerenter="select(source.id)"
                @focus="select(source.id)"
              >
                <img
                  :src="source.logo"
                  alt=""
                  width="24"
                  height="24"
                  loading="lazy"
                  decoding="async"
                ><span>{{ source.name }}</span>
              </button>
            </div>
          </div>

          <div class="imports__actions">
            <a class="btn btn--primary" :href="primaryHref">{{ t('landing.imports.primary') }}</a>
            <a
              v-if="!user"
              class="link"
              href="/cabinet/#/login"
            >{{ t('landing.imports.secondary') }}</a>
          </div>
        </div>

        <div
          class="imports__preview"
          :style="{ '--imp-hue': active.colour }"
          aria-hidden="true"
        >
          <div class="stage imp-stage">
            <div class="imp-sheet">
              <div class="imp-sheet__bar">
                <span class="imp-sheet__title">{{ t('landing.imports.preview.title') }}</span>
                <span class="imp-sheet__brand"><span>Li</span>stify</span>
              </div>
              <div class="imp-sheet__body">
                <div class="imp-sheet__source">
                  <img
                    :src="active.logo"
                    alt=""
                    width="32"
                    height="32"
                  >
                  <span class="imp-sheet__name">{{ active.name }}</span>
                  <span class="imp-sheet__tag">
                    <svg viewBox="0 0 256 256"><use :href="'#' + active.groupIcon" /></svg>{{ t(active.groupKey) }}
                  </span>
                </div>

                <div class="imp-stats">
                  <div>
                    <b>{{ active.added }}</b>
                    <span>{{ t('landing.imports.preview.toAdd') }}</span>
                  </div>
                  <div>
                    <b>{{ active.skipped }}</b>
                    <span>{{ t('landing.imports.preview.skipped') }}</span>
                  </div>
                </div>

                <ul class="imp-rows">
                  <li
                    v-for="(row, i) in active.rows"
                    :key="row.title"
                  >
                    <span class="imp-rows__no">{{ String(i + 1).padStart(2, '0') }}</span>
                    <span class="imp-rows__title">{{ row.title }}</span>
                    <span
                      class="imp-rows__status"
                      :class="{ 'is-live': isLive(row.status) }"
                    >{{ t(`store.labels.${row.status}`) }}</span>
                  </li>
                </ul>

                <div class="imp-sheet__foot">
                  <span class="imp-sheet__btn">{{ t('settings.external.preview.importButton', { count: active.added }) }}</span>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>

      <p class="sr-only" aria-live="polite">
        {{ statusText }}
      </p>
    </div>
  </section>
</template>

<script setup>
import {
  computed, onBeforeUnmount, onMounted, ref,
} from 'vue'
import { useI18n } from 'vue-i18n'
import {
  DEFAULT_IMPORT_SOURCE, importGroups, importSources,
} from '../data/imports.js'

/* The intake desk: every service Listify can import from, grouped by shelf. Pointing at, focusing
   or tapping a chip swaps the example import preview beside it: the source's own mark, how many
   records would be added or skipped, four rows with the app's own status labels, and the Import N
   button. The preview is an illustration (aria-hidden); the live region below reads the change to
   assistive tech in one sentence. Nothing here is fetched or stored. */
const { t } = useI18n()
const activeId = ref(DEFAULT_IMPORT_SOURCE)

const active = computed(() =>
  importSources.find(source => source.id === activeId.value) ?? importSources[0],
)

const statusText = computed(() => t('landing.imports.status', {
  source: active.value.name,
  added: active.value.added,
  skipped: active.value.skipped,
}))

const select = id => {
  activeId.value = id
}

const liveStatuses = new Set(['playing_now', 'watching_now', 'read_now', 'on_repeat'])
const isLive = status => liveStatuses.has(status)

/* Signed-in readers land straight on the import shelves; guests go through registration. The
   profile lives in the same origin's localStorage (as SiteNav reads it), so the prerendered guest
   link is swapped after mount and the browser back/forward cache refreshes it again. */
const user = ref(null)
const primaryHref = computed(() =>
  user.value ? '/cabinet/#/settings/import' : '/cabinet/#/register',
)

const syncUser = () => {
  try {
    const token = localStorage.getItem('listify_access_token')
    const raw = localStorage.getItem('listify_user')
    user.value = token && raw ? JSON.parse(raw) : null
  } catch {
    user.value = null
  }
}

const onStorage = event => {
  if (!event.key || event.key.startsWith('listify_')) syncUser()
}

onMounted(() => {
  syncUser()
  addEventListener('storage', onStorage)
  addEventListener('pageshow', syncUser)
  addEventListener('focus', syncUser)
})

onBeforeUnmount(() => {
  removeEventListener('storage', onStorage)
  removeEventListener('pageshow', syncUser)
  removeEventListener('focus', syncUser)
})
</script>
