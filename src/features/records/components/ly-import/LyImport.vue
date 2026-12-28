<script setup>
import {
  ref,
  toRefs
} from 'vue'
import ImportIcon from 'phosphor-vue/dist/esm/components/PhDownloadSimple.vue.js'
import {
  NButton,
  NIcon,
  NTooltip,
  NModal
} from 'naive-ui'
import { renderIcon } from '@/utils/render-icon'
import { useGridStore } from '@/stores/grid.store'
import { useI18n } from 'vue-i18n'
import LyImportPanel from './LyImportPanel.vue'

const { t } = useI18n()
const gridStore = useGridStore()

const showModal = ref(false)

const props = defineProps({
  variant: {
    type: String,
    required: true,
    default: 'inline',
    validator: value =>
      ['inline', 'minified', 'hidden', 'embedded'].includes(value),
  },
})

const { variant } = toRefs(props)

defineExpose({ showModal })
</script>

<template>
  <n-button
    v-if="variant === 'inline'"
    secondary
    :render-icon="renderIcon(ImportIcon)"
    @click="showModal = true"
  >
    {{ t('userProfile.importCollection') }}
  </n-button>

  <template v-else-if="variant === 'minified'">
    <n-tooltip trigger="hover">
      <template #trigger>
        <n-button
          quaternary
          size="small"
          @click="showModal = true"
        >
          <template #icon>
            <n-icon
              :component="ImportIcon"
              :size="18"
            />
          </template>
          <span v-if="gridStore.screenLargerThen('s')">
            {{ t('common.import') }}
          </span>
        </n-button>
      </template>
      {{ t('userProfile.importCollection') }}
    </n-tooltip>
  </template>

  <ly-import-panel v-if="variant === 'embedded'" />

  <n-modal
    v-if="variant !== 'embedded'"
    v-model:show="showModal"
    preset="card"
    :title="t('import.modalTitle')"
    transform-origin="center"
    to="body"
    :style="{ width: gridStore.currentBreakpoint === 'xs' ? '300px' : '530px' }"
    :size="gridStore.currentBreakpoint === 'xs' ? 'medium' : 'huge'"
  >
    <ly-import-panel @uploaded="showModal = false" />
  </n-modal>
</template>
