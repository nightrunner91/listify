<template>
  <div class="lf-box">
    <div v-for="list in lists" :key="list.titleKey" class="lf-listrow">
      <div><b>{{ t(list.titleKey) }}</b><small>{{ t('landing.demo.lists.meta', { count: list.count, time: t(list.updatedKey) }) }}</small></div>
    </div>
  </div>
</template>

<script setup>
import { useI18n } from 'vue-i18n'

/* A custom list, or the pair of them, as the collection screen draws it. */
defineProps({
  lists: {
    type: Array,
    required: true 
  } 
})

const { t } = useI18n()
</script>
