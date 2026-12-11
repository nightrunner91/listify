<template>
  <span class="lf-status lf-status--cycle">
    <span v-for="option in options" :key="option.labelKey" class="lf-status__opt">
      <svg viewBox="0 0 256 256"><use :href="'#' + option.icon" /></svg>{{ t(option.labelKey) }}
    </span>
  </span>
</template>

<script setup>
import { useI18n } from 'vue-i18n'
import { statuses } from '../../data/demo.js'

/* The status on a row, one label per choice in the same cell: the features tile changes it as its
   loop runs, and the widest label sizes the chip, so the row never shifts between two statuses.
   11-demos.css shows the first label alone until that loop is built. */
const options = Object.values(statuses)
const { t } = useI18n()
</script>
