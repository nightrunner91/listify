<template>
  <div id="panel-shows" class="lf-page" aria-hidden="true">
    <div class="lf-pagehead">
      <div class="lf-h1">
        TV Shows <span class="lf-h1__count">116</span>
      </div>
      <span class="lf-ghost"><svg viewBox="0 0 256 256"><use href="#i-funnel" /></svg>Status</span>
    </div>
    <div class="lf-search">
      <svg viewBox="0 0 256 256"><use href="#i-search" /></svg>Search in TV Shows...
    </div>
    <div class="lf-rows">
      <RecordRow
        v-for="(show, i) in shows"
        :key="show.title"
        :record="show"
        :index="i + 1"
      />
    </div>
  </div>
</template>

<script setup>
import RecordRow from './RecordRow.vue'
import { shows } from '../../data/demo.js'

/* The collection screen: the TV Shows list, twelve rows and their statuses. */
</script>
