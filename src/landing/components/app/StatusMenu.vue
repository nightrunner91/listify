<template>
  <div class="lf-pop lf-pop--right lf-pop--compact">
    <div
      v-for="(status, key, position) in statuses"
      :key="key"
      class="lf-pop__item"
      :class="{ 'is-on': position === 0 }"
    >
      <svg viewBox="0 0 256 256"><use :href="'#' + status.icon" /></svg>{{ t(status.labelKey) }}
    </div>
  </div>
</template>

<script setup>
import { useI18n } from 'vue-i18n'
import { statuses } from '../../data/demo.js'

const { t } = useI18n()

/* The status menu the app opens on a row: six choices, the current one marked. */
</script>
