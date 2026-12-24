<script setup>
import {ref} from 'vue'
import {
  NCard,
  NSpace,
  NTabs,
  NTab
} from 'naive-ui'
import { useI18n } from 'vue-i18n'
import LyImport from '@/features/records/components/ly-import/LyImport.vue'
import ExternalImportPanel from './ExternalImportPanel.vue'

const { t } = useI18n()
const activeTab = ref('external')
</script>

<template>
  <n-space
    vertical
    :size="16"
  >
    <n-tabs
      :value="activeTab"
      type="segment"
      size="small"
      @update:value="activeTab = $event"
    >
      <n-tab name="external">
        {{ t('settings.importExport.tabs.external') }}
      </n-tab>
      <n-tab name="native">
        {{ t('settings.importExport.tabs.native') }}
      </n-tab>
    </n-tabs>

    <!-- begin::External Services -->
    <external-import-panel v-if="activeTab === 'external'" />

    <!-- begin::Native Listify Collection -->
    <n-card
      v-else
      :title="t('import.modalTitle')"
      size="small"
    >
      <ly-import variant="embedded" />
    </n-card>
    <!-- end::Native Listify Collection -->
  </n-space>
</template>
