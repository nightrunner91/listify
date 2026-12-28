<script setup>
import {
  computed,
  onMounted,
  ref,
} from 'vue'
import {
  useRoute,
  useRouter,
} from 'vue-router'
import { useI18n } from 'vue-i18n'
import {
  NAlert,
  NButton,
  NCard,
  NIcon,
  NSpace,
  NSpin,
  NText,
  useMessage,
} from 'naive-ui'
import PhCheck from 'phosphor-vue/dist/esm/components/PhCheck.vue.js'
import PhX from 'phosphor-vue/dist/esm/components/PhX.vue.js'
import { api } from '@/api/client'
import { errorMessage as resolveErrorMessage } from '@/utils/error-message'
import { scopeItems } from '@/utils/oauth-scopes'

const route = useRoute()
const router = useRouter()
const message = useMessage()
const { t } = useI18n()

const state = ref('loading')
const consent = ref(null)
const errorCode = ref('')
const submitting = ref(false)

const requestId = computed(() => (
  typeof route.query.request_id === 'string' ? route.query.request_id : ''
))

const scopes = computed(() => {
  const value = consent.value?.scopes
  if (Array.isArray(value)) return value
  if (typeof value === 'string') return value.split(/\s+/).filter(Boolean)
  return []
})

const hasWriteScope = computed(() => scopes.value.includes('write'))

const permissionItems = computed(() => (
  scopeItems(scopes.value, t, 'oauthConsent.scopes')
))

const errorText = computed(() => resolveErrorMessage(
  errorCode.value ? { code: errorCode.value } : null,
  t,
  'oauthConsent.error',
))

async function loadConsent() {
  if (!requestId.value) {
    state.value = 'error'
    errorCode.value = 'MISSING_REQUEST'
    return
  }

  state.value = 'loading'
  try {
    consent.value = await api.get(
      `/oauth/consent/${encodeURIComponent(requestId.value)}`,
    )
    state.value = 'ready'
  } catch (error) {
    errorCode.value = error?.code || 'UNKNOWN'
    state.value = 'error'
  }
}

async function decide(decision) {
  if (!consent.value || submitting.value) return
  submitting.value = true
  try {
    const data = await api.post(
      `/oauth/consent/${encodeURIComponent(requestId.value)}`,
      { decision },
    )
    if (data?.redirectUrl) {
      window.location.href = data.redirectUrl
      return
    }
    errorCode.value = 'UNKNOWN'
    state.value = 'error'
  } catch (error) {
    if (
      error?.code === 'CONSENT_EXPIRED' ||
      error?.code === 'CONSENT_ALREADY_PROCESSED' ||
      error?.code === 'CONSENT_NOT_FOUND'
    ) {
      errorCode.value = error.code
      state.value = 'error'
      return
    }
    message.error(resolveErrorMessage(error, t, 'oauthConsent.error'))
  } finally {
    submitting.value = false
  }
}

function goHome() {
  router.push('/start')
}

onMounted(loadConsent)
</script>

<template>
  <div class="oauth-consent">
    <n-card
      class="oauth-consent__card"
      size="large"
    >
      <div
        v-if="state === 'loading'"
        class="oauth-consent__center"
      >
        <n-spin size="large" />
        <n-text depth="3">
          {{ t('oauthConsent.loading') }}
        </n-text>
      </div>

      <div
        v-else-if="state === 'error'"
        class="oauth-consent__center"
      >
        <n-alert type="error">
          {{ errorText }}
        </n-alert>
        <n-button
          secondary
          @click="goHome"
        >
          {{ t('oauthConsent.back') }}
        </n-button>
      </div>

      <n-space
        v-else-if="consent"
        vertical
        :size="20"
      >
        <n-space
          vertical
          :size="4"
        >
          <h2 class="oauth-consent__title">
            {{ t('oauthConsent.title') }}
          </h2>
          <n-text depth="3">
            {{ t('oauthConsent.subtitle', { client: consent.clientName }) }}
          </n-text>
        </n-space>

        <div class="oauth-consent__scopes">
          <n-text strong>
            {{ t('oauthConsent.scopesTitle') }}
          </n-text>
          <ul>
            <li
              v-for="permission in permissionItems"
              :key="permission.key"
            >
              {{ permission.label }}
            </li>
          </ul>
        </div>

        <n-alert
          v-if="hasWriteScope"
          type="warning"
        >
          {{ t('oauthConsent.writeWarning') }}
        </n-alert>

        <n-text
          v-if="consent.redirectUri"
          depth="3"
        >
          {{ t('oauthConsent.redirectUri', { uri: consent.redirectUri }) }}
        </n-text>

        <n-space justify="end">
          <n-button
            :disabled="submitting"
            @click="decide('deny')"
          >
            <template #icon>
              <n-icon :component="PhX" />
            </template>
            {{ t('oauthConsent.deny') }}
          </n-button>
          <n-button
            type="primary"
            :loading="submitting"
            @click="decide('approve')"
          >
            <template #icon>
              <n-icon :component="PhCheck" />
            </template>
            {{ t('oauthConsent.allow') }}
          </n-button>
        </n-space>
      </n-space>
    </n-card>
  </div>
</template>

<style scoped lang="scss">
.oauth-consent {
  display: flex;
  align-items: center;
  justify-content: center;
  min-height: 100vh;
  padding: 24px;

  &__card {
    width: 100%;
    max-width: 560px;
  }

  &__center {
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 16px;
    padding: 24px 0;
  }

  &__title {
    margin: 0;
    font-size: 1.4rem;
  }

  &__scopes {
    ul {
      margin: 8px 0 0;
      padding-left: 20px;
    }

    li {
      margin: 4px 0;
    }
  }
}
</style>
