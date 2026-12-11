<template>
  <header class="nav nav--centre">
    <div class="wrap nav__bar">
      <a class="skip-link" href="#top">{{ t('landing.nav.skip') }}</a>
      <div class="nav__brand">
        <a class="nav__logo" href="#top"><span class="nav__logo__pre">Li</span>stify</a>
        <LandingLanguageSwitcher />
      </div>
      <nav class="nav__links" :aria-label="t('landing.nav.sections')">
        <a class="nav__link" href="#categories">{{ t('landing.nav.links.categories') }}</a>
        <a class="nav__link nav__link--people" href="#people">{{ t('landing.nav.links.people') }}</a>
        <a class="nav__link" href="#features">{{ t('landing.nav.links.features') }}</a>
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
        <a class="nav__link" href="/cabinet/#/login">{{ t('landing.nav.signIn') }}</a>
        <a class="btn btn--primary" href="/cabinet/#/register">{{ t('landing.nav.register') }}</a>
      </div>
    </div>
  </header>
</template>

<script setup>
import { useI18n } from 'vue-i18n'
import LandingLanguageSwitcher from './LandingLanguageSwitcher.vue'

const { t } = useI18n()
</script>
