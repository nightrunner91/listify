<template>
  <div id="panel-lists" class="lf-page" aria-hidden="true">
    <div class="lf-pagehead">
      <div class="lf-h1 lf-h1--sm">
        My PC Setup 2025 <span class="lf-h1__count">19</span>
      </div>
      <span class="lf-ghost"><svg viewBox="0 0 256 256"><use href="#i-share" /></svg>Share list</span>
    </div>
    <div class="lf-search">
      <svg viewBox="0 0 256 256"><use href="#i-search" /></svg>Search in this list...
    </div>
    <div class="lf-box lf-listbox">
      <div
        v-for="(row, i) in listRows"
        :key="row.title"
        class="lf-crow"
        :class="{ 'lf-crow--add': row.add }"
      >
        <span class="lf-crow__idx">{{ i + 1 }}</span><span class="lf-crow__title">{{ row.title }}</span><span v-if="row.note" class="lf-crow__note">{{ row.note }}</span><span v-if="row.add" class="lf-listrow__add"><svg viewBox="0 0 256 256"><use href="#i-plus" /></svg></span>
      </div>
    </div>
  </div>
</template>

<script setup>
import { listRows } from '../../data/demo.js'

/* The custom list screen: the setup list, its notes, and the add row at the foot. */
</script>
