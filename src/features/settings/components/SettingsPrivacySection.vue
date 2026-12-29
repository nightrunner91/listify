<script setup>
import {
  NCard,
  NSpace,
  NText
} from 'naive-ui'
import { useI18n } from 'vue-i18n'
import SettingsCustomListsSection from './SettingsCustomListsSection.vue'
import SettingsCategoriesSection from './SettingsCategoriesSection.vue'
import SettingsLoginHistorySection from './SettingsLoginHistorySection.vue'

const { t } = useI18n()
</script>

<template>
  <n-card
    :title="t('settings.privacy.title')"
    size="medium"
  >
    <n-space
      vertical
      :size="16"
    >
      <n-text depth="3">
        {{ t('settings.privacy.description') }}
      </n-text>
      <settings-categories-section />
      <settings-custom-lists-section />
      <settings-login-history-section />
    </n-space>
  </n-card>
</template>
