<script setup>
import { NModal } from 'naive-ui'
import { useGridStore } from '@/stores/grid.store'
import { useI18n } from 'vue-i18n'
import LyShareProfilePanel from './LyShareProfilePanel.vue'

const { t } = useI18n()
const gridStore = useGridStore()

defineProps({
  show: {
    type: Boolean,
    default: false
  },
  variant: {
    type: String,
    default: 'modal',
    validator: value => ['modal', 'inline'].includes(value),
  },
})

const emit = defineEmits(['update:show'])
</script>

<template>
  <n-modal
    v-if="variant !== 'inline'"
    :show="show"
    preset="card"
    transform-origin="center"
    to="body"
    :style="{ width: gridStore.currentBreakpoint === 'xs' ? '300px' : '530px' }"
    :title="t('publicProfile.shareModalTitle')"
    :size="gridStore.currentBreakpoint === 'xs' ? 'medium' : 'huge'"
    @update:show="emit('update:show', $event)"
  >
    <ly-share-profile-panel />
  </n-modal>
  <ly-share-profile-panel v-else />
</template>
