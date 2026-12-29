<script setup>
import { useI18n } from 'vue-i18n'
import { useRouter } from 'vue-router'
import {
  NButton,
  NResult
} from 'naive-ui'

const { t } = useI18n()
const router = useRouter()

function goHome() {
  router.push({ name: 'Start' })
}
</script>

<template>
  <n-result
    status="404"
    :title="t('notFound.title')"
    :description="t('notFound.description')"
    class="mt-16"
  >
    <template #footer>
      <n-button
        type="primary"
        @click="goHome"
      >
        {{ t('notFound.home') }}
      </n-button>
    </template>
  </n-result>
</template>
