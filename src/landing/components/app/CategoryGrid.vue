<template>
  <div class="lf-cards" :class="{ 'lf-cards--compact': compact }">
    <div
      v-for="category in categories"
      :key="category.slug"
      class="lf-card"
      :style="{ '--c': category.colour }"
    >
      <span class="lf-card__label">{{ t(category.key) }}</span><span class="lf-card__num">{{ category.count }}</span><svg class="lf-card__ic" viewBox="0 0 256 256"><use :href="'#' + category.icon" /></svg>
    </div>
  </div>
</template>

<script setup>
import { useI18n } from 'vue-i18n'
import { categories } from '../../data/categories.js'

/* The seven category cards, at the window's size or the tile's compact size. */
defineProps({
  compact: {
    type: Boolean,
    default: false 
  } 
})

const { t } = useI18n()
</script>
