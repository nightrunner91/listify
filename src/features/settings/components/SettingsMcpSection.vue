<script setup>
import {
  NCard,
  NSpace,
} from 'naive-ui'
import LyAgentConnect from '@/features/agent/components/LyAgentConnect.vue'
import LyAgentClients from '@/features/agent/components/LyAgentClients.vue'
import { useI18n } from 'vue-i18n'

const { t } = useI18n()
</script>

<template>
  <n-space
    vertical
    :size="20"
  >
    <n-card
      :title="t('agent.title')"
      size="medium"
    >
      <ly-agent-connect />
    </n-card>
    <n-card
      :title="t('agent.clientsTitle')"
      size="medium"
    >
      <ly-agent-clients />
    </n-card>
  </n-space>
</template>
