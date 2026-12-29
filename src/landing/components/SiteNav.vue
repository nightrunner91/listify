<template>
  <header class="nav nav--centre">
    <div class="wrap nav__bar">
      <a class="skip-link" href="#top">{{ t('landing.nav.skip') }}</a>
      <div class="nav__brand">
        <a
          class="nav__logo"
          href="#top"
          aria-label="Listify"
        >
          <ly-brand-logo alt="" />
        </a>
        <LandingLanguageSwitcher />
      </div>
      <nav class="nav__links" :aria-label="t('landing.nav.sections')">
        <a class="nav__link" href="#categories">{{ t('landing.nav.links.categories') }}</a>
        <a class="nav__link" href="#imports">{{ t('landing.nav.links.features') }}</a>
        <a class="nav__link" href="#imports">{{ t('landing.nav.links.imports') }}</a>
        <a class="nav__link nav__link--people" href="#people">{{ t('landing.nav.links.people') }}</a>
        <a class="nav__link" href="#faq">{{ t('landing.nav.links.faq') }}</a>
      </nav>
      <div class="nav__actions">
        <button
          class="theme-toggle"
          type="button"
          data-theme-toggle
          :aria-label="t('landing.nav.themeLight')"
          :title="t('landing.nav.themeLight')"
        >
          <svg class="theme-toggle__ic theme-toggle__sun" viewBox="0 0 256 256" aria-hidden="true"><use href="#i-sun" /></svg>
          <svg class="theme-toggle__ic theme-toggle__moon" viewBox="0 0 256 256" aria-hidden="true"><use href="#i-moon" /></svg>
        </button>
        <a
          v-if="user"
          class="nav__avatar"
          href="/cabinet/"
          :aria-label="accountLabel"
          :title="accountLabel"
        >
          <img
            v-if="avatarSrc && !avatarFailed"
            :src="avatarSrc"
            alt=""
            width="36"
            height="36"
            @error="avatarFailed = true"
          >
          <span v-else class="nav__avatar__fallback" aria-hidden="true">{{ userInitial }}</span>
        </a>
        <template v-else>
          <a class="nav__link" href="/cabinet/#/login">{{ t('landing.nav.signIn') }}</a>
          <a class="btn btn--primary" href="/cabinet/#/register">{{ t('landing.nav.register') }}</a>
        </template>
      </div>
    </div>
  </header>
</template>

<script setup>
import {
  computed, onBeforeUnmount, onMounted, ref
} from 'vue'
import { useI18n } from 'vue-i18n'
import LyBrandLogo from '@/components/base/ly-logo/LyBrandLogo.vue'
import LandingLanguageSwitcher from './LandingLanguageSwitcher.vue'
import { avatarUrl } from '@/utils/avatar'

const { t } = useI18n()

/* The landing and the cabinet share the origin, so the signed-in profile the cabinet stores in
   localStorage is read directly; the session itself lives in memory and an httpOnly cookie. The
   server render keeps the guest actions; the browser swaps in the avatar after mount and picks up
   changes made in another tab or on the way back from the cabinet (bfcache / tab focus). */
const user = ref(null)
const avatarFailed = ref(false)

const syncUser = () => {
  try {
    const raw = localStorage.getItem('listify_user')
    const next = raw ? JSON.parse(raw) : null
    const nextUser = next && typeof next === 'object' ? next : null
    if (JSON.stringify(nextUser) !== JSON.stringify(user.value)) {
      user.value = nextUser
      avatarFailed.value = false
    }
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
  document.addEventListener('visibilitychange', syncUser)
})

onBeforeUnmount(() => {
  removeEventListener('storage', onStorage)
  removeEventListener('pageshow', syncUser)
  removeEventListener('focus', syncUser)
  document.removeEventListener('visibilitychange', syncUser)
})

const displayName = computed(() => user.value?.username || user.value?.email || '')
const avatarSrc = computed(() => user.value ? avatarUrl(user.value) : '')
const userInitial = computed(() => displayName.value.trim().charAt(0).toUpperCase() || '?')
const accountLabel = computed(() => {
  const name = displayName.value
  return name ? `${t('landing.nav.account')}: ${name}` : t('landing.nav.account')
})
</script>
