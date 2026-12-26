<template>
  <section id="showcase" class="hero--stage" aria-labelledby="showcase-h">
    <h2 id="showcase-h" class="sr-only">
      {{ t('landing.showcase.headingSr') }}
    </h2>
    <div class="wrap">
      <div class="hero-stage">
        <div class="hero-stage__tabs" role="group" :aria-label="t('landing.showcase.screensLabel')">
          <span class="hero-tabs__thumb" aria-hidden="true" />
          <button
            v-for="screen in screens"
            :id="screen.tabId"
            :key="screen.id"
            class="hero-tab"
            type="button"
            :aria-pressed="screen.id === 'collection' ? 'true' : 'false'"
            :aria-controls="screen.panelId"
            :data-screen="screen.id"
          >
            {{ t(screen.labelKey) }}
          </button>
        </div>

        <div class="stage stage--hero hero-stage__frame">
          <AppWindow />
          <div class="hero-stage__fade" aria-hidden="true" />
        </div>
      </div>
    </div>
  </section>
</template>

<script setup>
import AppWindow from './app/AppWindow.vue'
import { screens } from '../data/demo.js'

/* The window: five tabs over one full-width screen of the app. The tabs switch between Dashboard,
   Collection, List, Profile and Activity by hand (js/heroTabs.js); the ids here are what it binds to. */
import { useI18n } from 'vue-i18n'

const { t } = useI18n()
</script>
