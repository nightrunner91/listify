<template>
  <div :id="id" class="lf-page" :aria-hidden="ariaHidden">
    <div class="lf-pagehead">
      <div class="lf-h1">
        My Collection
      </div>
      <span class="lf-ghost">Share Profile</span>
    </div>
    <span class="lf-label">Categories</span>
    <CategoryGrid />
    <div class="lf-labelrow">
      <span class="lf-label">Custom lists</span><span class="lf-listrow__add"><svg viewBox="0 0 256 256"><use href="#i-plus" /></svg></span>
    </div>
    <CustomListRows :lists="customLists" />
    <span class="lf-label">Recent activity</span>
    <div class="lf-timeline">
      <div v-for="event in activity" :key="event.time" class="lf-event">
        {{ event.text }}<b>{{ event.title }}</b>{{ event.suffix }}<time>{{ event.time }}</time>
      </div>
    </div>
  </div>
</template>

<script setup>
import CategoryGrid from './CategoryGrid.vue'
import CustomListRows from './CustomListRows.vue'
import {
  activity, customLists 
} from '../../data/demo.js'

defineProps({
  id: {
    type: String,
    required: true 
  },
  ariaHidden: {
    type: String,
    default: 'false' 
  },
})
</script>
