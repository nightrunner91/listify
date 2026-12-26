<script setup>
import {NCard} from 'naive-ui'
import { useI18n } from 'vue-i18n'
import LyExport from '@/features/records/components/ly-export/LyExport.vue'

const { t } = useI18n()
</script>

<template>
  <n-card
    :title="t('export.modalTitle')"
    size="medium"
  >
    <ly-export variant="embedded" />
  </n-card>
</template>
