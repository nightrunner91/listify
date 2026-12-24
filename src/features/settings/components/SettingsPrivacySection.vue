<script setup>
import {
  NCard,
  NSpace,
  NText
} from 'naive-ui'
import { useI18n } from 'vue-i18n'
import LyShareProfile from '@/features/public/components/LyShareProfile.vue'

const { t } = useI18n()
</script>

<template>
  <n-card
    :title="t('settings.privacy.title')"
    size="small"
  >
    <n-space
      vertical
      :size="16"
    >
      <n-text depth="3">
        {{ t('settings.privacy.description') }}
      </n-text>
      <ly-share-profile variant="inline" />
    </n-space>
  </n-card>
</template>
