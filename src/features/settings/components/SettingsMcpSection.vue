<script setup>
import {
  NCard,
  NDivider,
  NSpace,
} from 'naive-ui'
import LyAgentConnect from '@/features/agent/components/LyAgentConnect.vue'
import LyAgentClients from '@/features/agent/components/LyAgentClients.vue'
import { useI18n } from 'vue-i18n'

const { t } = useI18n()
</script>

<template>
  <n-card
    :title="t('agent.title')"
    size="medium"
  >
    <n-space
      vertical
      :size="20"
    >
      <ly-agent-connect />
      <n-divider class="settings-mcp__divider" />
      <ly-agent-clients />
    </n-space>
  </n-card>
</template>

<style scoped>
.settings-mcp__divider {
  margin: 0;
}
</style>
