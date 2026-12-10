<template>
  <div class="lf-pop lf-pop--right lf-pop--compact">
    <div
      v-for="(status, key, position) in statuses"
      :key="key"
      class="lf-pop__item"
      :class="{ 'is-on': position === 0 }"
    >
      <svg viewBox="0 0 256 256"><use :href="'#' + status.icon" /></svg>{{ status.label }}
    </div>
  </div>
</template>

<script setup>
import { statuses } from '../../data/demo.js'

/* The status menu the app opens on a row: six choices, the current one marked. */
</script>
