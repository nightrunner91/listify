<script setup>
import {
  onMounted,
  ref
} from 'vue'
import { useI18n } from 'vue-i18n'
import {
  NAlert,
  NButton,
  NEmpty,
  NList,
  NListItem,
  NSpace,
  NSpin,
  NTag,
  NText
} from 'naive-ui'
import { api } from '@/api/client'
import { errorMessage } from '@/utils/error-message'

const {
  t, locale 
} = useI18n()

const events = ref([])
const loading = ref(true)
const loadError = ref(null)

function deviceLabel(event) {
  const parts = [event.browser, event.os].filter(Boolean)
  return parts.length
    ? parts.join(' · ')
    : t('settings.privacy.loginHistory.unknownDevice')
}

function sourceLabel(source) {
  return source === 'google'
    ? t('settings.privacy.loginHistory.sourceGoogle')
    : t('settings.privacy.loginHistory.sourcePassword')
}

function formatDate(value) {
  if (!value) return '—'
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return '—'
  try {
    return new Intl.DateTimeFormat(locale.value, {
      dateStyle: 'medium',
      timeStyle: 'short',
    }).format(date)
  } catch {
    return date.toLocaleString()
  }
}

async function loadHistory() {
  loading.value = true
  loadError.value = null
  try {
    const data = await api.get('/auth/login-history')
    events.value = Array.isArray(data) ? data : []
  } catch (error) {
    loadError.value = errorMessage(error, t, 'settings.privacy.loginHistory.error')
  } finally {
    loading.value = false
  }
}

onMounted(loadHistory)
</script>

<template>
  <n-space
    vertical
    :size="12"
  >
    <n-text
      depth="3"
      class="fz-12 font-weight-600 letter-spacing-1 settings-login-history__title"
    >
      {{ t('settings.privacy.loginHistory.title') }}
    </n-text>

    <n-text depth="3">
      {{ t('settings.privacy.loginHistory.description') }}
    </n-text>

    <n-spin
      v-if="loading"
      size="small"
    />

    <n-alert
      v-else-if="loadError"
      type="error"
      :bordered="false"
    >
      <n-space
        vertical
        :size="8"
      >
        <n-text>{{ loadError }}</n-text>
        <n-button
          size="small"
          secondary
          @click="loadHistory"
        >
          {{ t('settings.privacy.loginHistory.retry') }}
        </n-button>
      </n-space>
    </n-alert>

    <n-empty
      v-else-if="!events.length"
      :description="t('settings.privacy.loginHistory.empty')"
      class="py-4"
    />

    <n-list
      v-else
      bordered
    >
      <n-list-item
        v-for="event in events"
        :key="event.id"
      >
        <div class="settings-login-history__row">
          <div class="settings-login-history__main">
            <n-text>{{ deviceLabel(event) }}</n-text>
            <n-text
              depth="3"
              class="fz-12"
            >
              {{ event.ip }}
            </n-text>
          </div>
          <n-space
            align="center"
            :size="8"
            class="settings-login-history__meta"
          >
            <n-tag
              size="small"
              :bordered="false"
            >
              {{ sourceLabel(event.source) }}
            </n-tag>
            <n-text
              depth="3"
              class="fz-12"
            >
              {{ formatDate(event.createdAt) }}
            </n-text>
          </n-space>
        </div>
      </n-list-item>
    </n-list>
  </n-space>
</template>

<style scoped>
.settings-login-history__title {
  text-transform: uppercase;
}

.settings-login-history__row {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 8px 16px;
  width: 100%;
}

.settings-login-history__main {
  display: flex;
  flex-direction: column;
  min-width: 0;
}

.settings-login-history__meta {
  flex-wrap: wrap;
}
</style>
