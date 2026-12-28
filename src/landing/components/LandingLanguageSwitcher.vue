<template>
  <div ref="root" class="lang">
    <button
      ref="button"
      class="lang__btn"
      type="button"
      aria-haspopup="menu"
      :aria-expanded="open"
      :aria-label="t('landing.nav.languageCurrent', { name: current.label })"
      :title="t('landing.nav.languageCurrent', { name: current.label })"
      @click="toggle"
      @keydown.esc.prevent="close(true)"
    >
      <span class="lang__flag fi fis" :class="`fi-${current.flag}`" aria-hidden="true" />
      <span class="lang__code" aria-hidden="true">{{ current.code.toUpperCase() }}</span>
      <svg class="lang__chev" viewBox="0 0 256 256" aria-hidden="true"><use href="#i-chev-down" /></svg>
    </button>

    <ul
      v-show="open"
      ref="menu"
      class="lang__menu"
      role="menu"
      :aria-label="t('landing.nav.languageMenu')"
      @keydown.esc.prevent="close(true)"
    >
      <li v-for="option in locales" :key="option.code" role="none">
        <a
          class="lang__item"
          :class="{ 'is-on': option.code === current.code }"
          :href="option.path"
          :hreflang="option.code"
          :lang="option.code"
          role="menuitem"
          :aria-current="option.code === current.code ? 'true' : undefined"
          @click="choose(option, $event)"
        >
          <span class="lang__flag fi fis" :class="`fi-${option.flag}`" aria-hidden="true" />
          <span class="lang__name">{{ option.label }}</span>
          <svg class="lang__check" viewBox="0 0 256 256" aria-hidden="true"><use href="#i-check" /></svg>
        </a>
      </li>
    </ul>
  </div>
</template>

<script setup>
import {
  computed, nextTick, onBeforeUnmount, onMounted, ref
} from 'vue'
import { useI18n } from 'vue-i18n'
import { LANDING_LOCALES } from '../locales.mjs'
import { setAccountLocale } from '@/utils/theme-sync.js'
import { writeLocaleCookie } from '@/utils/locale-cookie.js'

/* The language control, right of the name. Each item is a link to that language's static page:
   the build prerenders one page per locale, so a switch is a normal navigation and the copy,
   <html lang> and metadata change together. The choice is stored under the cabinet's key, so the
   app opens in the same language afterwards. */

const {
  t, locale 
} = useI18n()
const locales = LANDING_LOCALES
const open = ref(false)
const root = ref(null)
const button = ref(null)
const menu = ref(null)

const current = computed(() => locales.find(option => option.code === locale.value) ?? locales[0])

const close = (focusButton = false) => {
  open.value = false
  if (focusButton) button.value?.focus()
}

const openMenu = () => {
  open.value = true
  nextTick(() => menu.value?.querySelector('a')?.focus())
}

const toggle = () => {
  if (open.value) close()
  else openMenu()
}

const choose = async (option, event) => {
  const same = option.code === current.value.code
  event.preventDefault()
  close()
  writeLocaleCookie(option.code)
  try {
    localStorage.setItem('ly_i18n_locale', option.code)
    if (!same) sessionStorage.setItem('listify_locale_pending', option.code)
  } catch {
    /* private mode: the navigation still lands on the chosen language */
  }
  if (same) {
    try { sessionStorage.removeItem('listify_locale_pending') } catch { /* private mode */ }
    void setAccountLocale(option.code)
    return
  }
  /* Save to the account before navigating so the next page cannot read the old language and
     bounce back. A slow request does not hold the link longer than a moment; the pending marker
     lets the next page keep the local choice and finish the sync. */
  await Promise.race([
    setAccountLocale(option.code, { keepalive: true }),
    new Promise(resolve => setTimeout(resolve, 700)),
  ])
  window.location.assign(option.path)
}

const onPointerDown = event => {
  if (open.value && root.value && !root.value.contains(event.target)) close()
}

const onKeydown = event => {
  if (event.key === 'Escape' && open.value) close(true)
}

onMounted(() => {
  document.addEventListener('pointerdown', onPointerDown)
  document.addEventListener('keydown', onKeydown)
})

onBeforeUnmount(() => {
  document.removeEventListener('pointerdown', onPointerDown)
  document.removeEventListener('keydown', onKeydown)
})
</script>
