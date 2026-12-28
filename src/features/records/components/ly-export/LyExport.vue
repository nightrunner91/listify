<script setup>
import { ref } from 'vue'
import ExportIcon from 'phosphor-vue/dist/esm/components/PhExport.vue.js'
import {
  NButton,
  NIcon,
  NTooltip,
  NModal
} from 'naive-ui'
import { renderIcon } from '@/utils/render-icon'
import { useGridStore } from '@/stores/grid.store'
import { useI18n } from 'vue-i18n'
import LyExportPanel from './LyExportPanel.vue'

const { t } = useI18n()
const gridStore = useGridStore()

const showModal = ref(false)

defineProps({
  variant: {
    type: String,
    required: false,
    default: 'minified',
    validator: value => ['inline', 'minified', 'hidden', 'embedded'].includes(value),
  },
})

defineExpose({ showModal })
</script>

<template>
  <!-- begin::Export Trigger (Minified) -->
  <template v-if="variant === 'minified'">
    <n-tooltip trigger="hover">
      <template #trigger>
        <n-button
          quaternary
          size="small"
          @click="showModal = true"
        >
          <template #icon>
            <n-icon
              :component="ExportIcon"
              :size="18"
            />
          </template>
          <span v-if="gridStore.screenLargerThen('s')">
            {{ t('common.export') }}
          </span>
        </n-button>
      </template>
      {{ t('userProfile.exportCollection') }}
    </n-tooltip>
  </template>
  <!-- end::Export Trigger (Minified) -->

  <!-- begin::Export Trigger (Inline) -->
  <n-button
    v-else-if="variant === 'inline'"
    secondary
    :render-icon="renderIcon(ExportIcon)"
    @click="showModal = true"
  >
    {{ t('userProfile.exportCollection') }}
  </n-button>
  <!-- end::Export Trigger (Inline) -->

  <!-- begin::Embedded Panel -->
  <ly-export-panel v-else-if="variant === 'embedded'" />
  <!-- end::Embedded Panel -->

  <!-- begin::Export Modal -->
  <n-modal
    v-if="variant !== 'embedded'"
    v-model:show="showModal"
    preset="card"
    :title="t('export.modalTitle')"
    transform-origin="center"
    to="body"
    :style="{ width: gridStore.currentBreakpoint === 'xs' ? '300px' : '530px' }"
    :size="gridStore.currentBreakpoint === 'xs' ? 'medium' : 'huge'"
  >
    <ly-export-panel />
  </n-modal>
  <!-- end::Export Modal -->
</template>
