<script setup>
import {ref} from 'vue'
import {
  NCard,
  NSpace,
  NText,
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
  <n-card
    :title="t('import.modalTitle')"
    size="medium"
  >
    <n-space
      vertical
      :size="16"
    >
      <n-text depth="3">
        {{ t('settings.external.description') }}
      </n-text>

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
      <ly-import
        v-else
        variant="embedded"
      />
      <!-- end::Native Listify Collection -->
    </n-space>
  </n-card>
</template>
