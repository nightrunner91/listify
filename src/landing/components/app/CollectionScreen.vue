<template>
  <div :id="id" class="lf-page" :aria-hidden="ariaHidden">
    <div class="lf-pagehead">
      <div class="lf-h1">
        {{ t('categories.start') }}
      </div>
      <span class="lf-ghost">{{ t('landing.demo.shareProfile') }}</span>
    </div>
    <span class="lf-label">{{ t('home.categories') }}</span>
    <CategoryGrid />
    <div class="lf-labelrow">
      <span class="lf-label">{{ t('customLists.title') }}</span><span class="lf-listrow__add"><svg viewBox="0 0 256 256"><use href="#i-plus" /></svg></span>
    </div>
    <CustomListRows :lists="customLists" />
    <span class="lf-label">{{ t('timeline.title') }}</span>
    <div class="lf-timeline">
      <i18n-t
        v-for="event in activity"
        :key="event.key + event.title"
        :keypath="`landing.demo.activity.${event.key}`"
        tag="div"
        class="lf-event"
      >
        <template #title><b>{{ event.title }}</b></template>
        <template #time><time>{{ t(event.timeKey) }}</time></template>
      </i18n-t>
    </div>
  </div>
</template>

<script setup>
import { useI18n } from 'vue-i18n'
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

const { t } = useI18n()
</script>
