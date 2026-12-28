<script setup>
import {
  nextTick, onMounted, ref
} from 'vue'
import { useI18n } from 'vue-i18n'
import {
  useRoute,
  useRouter
} from 'vue-router'
import {
  useMessage,
  NCard,
  NForm,
  NFormItem,
  NInput,
  NButton,
  NSpace,
  NH3,
  NText,
  NLayout,
  NGrid,
  NGi
} from 'naive-ui'
import 'altcha'
import 'altcha/i18n/en'
import 'altcha/i18n/de'
import 'altcha/i18n/es-es'
import 'altcha/i18n/fr-fr'
import 'altcha/i18n/pl'
import 'altcha/i18n/ro'
import 'altcha/i18n/ru'
import 'altcha/i18n/uk'
import { getApiBaseUrl } from '@/api/client'
import { useAuthStore } from '@/stores/auth.store'
import { useRecordsStore } from '@/stores/records.store'
import { useThemeStore } from '@/stores/theme.store'
import {
  consumeRedirect,
  peekRedirect,
  sanitizeRedirect
} from '@/features/auth/redirect.js'

const router = useRouter()
const route = useRoute()
const message = useMessage()
const authStore = useAuthStore()
const recordsStore = useRecordsStore()
const themeStore = useThemeStore()
const {
  t, locale
} = useI18n()

const loading = ref(false)
const formRef = ref(null)
const captchaEnabled = ref(false)
const captchaPayload = ref('')
const captchaRef = ref(null)
const captchaChallengeUrl = `${getApiBaseUrl()}/auth/captcha/challenge`

const formModel = ref({
  email: '',
  password: '',
  confirmPassword: '',
  website: ''
})

onMounted(async () => {
  const providers = await authStore.fetchAuthProviders()
  captchaEnabled.value = Boolean(providers?.captcha)
})

function handleCaptchaStateChange(event) {
  const {
    state, payload
  } = event.detail ?? {}
  if (state === 'verified' && payload) {
    captchaPayload.value = typeof payload === 'string' ? payload : JSON.stringify(payload)
  } else {
    captchaPayload.value = ''
  }
}

function currentRedirectTarget() {
  const queryTarget = sanitizeRedirect(route.query.redirect, '')
  return queryTarget || peekRedirect('/')
}

function goToLogin() {
  const target = currentRedirectTarget()
  if (target && target !== '/') {
    router.push({
      path: '/login',
      query: { redirect: target } 
    })
  } else {
    router.push('/login')
  }
}

function resetCaptcha() {
  captchaPayload.value = ''
  const widget = captchaRef.value
  if (!widget) return
  widget.reset?.()
  nextTick(() => {
    try {
      widget.verify?.()
    } catch {
      // The widget will fetch and solve a fresh challenge on its own.
    }
  })
}

const rules = {
  email: {
    required: true,
    message: t('validation.emailRequired'),
    trigger: 'blur'
  },
  password: {
    required: true,
    message: t('validation.passwordRequired'),
    trigger: 'blur',
    min: 8
  },
  confirmPassword: {
    required: true,
    trigger: 'blur',
    validator: (rule, value) => {
      if (!value) return new Error(t('validation.confirmPasswordRequired'))
      if (value !== formModel.value.password) return new Error(t('validation.passwordMismatch'))
      return true
    }
  }
}

async function handleRegister() {
  formRef.value?.validate(async (errors) => {
    if (!errors) {
      if (captchaEnabled.value && !captchaPayload.value) {
        message.error(t('auth.register.captchaRequired'))
        return
      }
      loading.value = true
      try {
        const queryTarget = sanitizeRedirect(route.query.redirect, '')
        const extra = { website: formModel.value.website }
        if (captchaEnabled.value) extra.altcha = captchaPayload.value
        await authStore.register(formModel.value.email, formModel.value.password, extra)
        await Promise.all([
          recordsStore.restoreRecords(),
          themeStore.restoreTheme(),
        ])
        message.success(t('auth.register.successMessage'))
        const storedTarget = consumeRedirect('/')
        router.replace(queryTarget || storedTarget)
      } catch (error) {
        message.error(error.message || t('auth.register.errorMessage'))
        if (captchaEnabled.value) resetCaptcha()
      } finally {
        loading.value = false
      }
    }
  })
}
</script>

<template>
  <n-layout position="absolute">
    <n-space
      vertical
      justify="center"
      align="center"
      class="h-100 p-4"
    >
      <n-grid :cols="24">
        <n-gi
          :span="24"
          :m="16"
          :l="10"
          :offset="0"
          :m-offset="4"
          :l-offset="7"
        >
          <n-card
            size="huge"
            content-class="p-14"
            class="min-w-500"
          >
            <n-space
              vertical
              :size="32"
            >
              <n-space
                vertical
                align="center"
                :size="2"
              >
                <n-h3 class="mb-0">
                  {{ $t('auth.register.title') }}
                </n-h3>
                <n-text depth="3">
                  {{ $t('auth.register.subtitle') }}
                </n-text>
              </n-space>

              <n-form
                ref="formRef"
                :model="formModel"
                :rules="rules"
                size="large"
                @keyup.enter="handleRegister"
              >
                <div
                  class="honeypot"
                  aria-hidden="true"
                >
                  <label>
                    Website
                    <input
                      v-model="formModel.website"
                      type="text"
                      name="website"
                      tabindex="-1"
                      autocomplete="off"
                    >
                  </label>
                </div>

                <n-form-item
                  path="email"
                  :label="$t('auth.login.emailLabel')"
                >
                  <n-input
                    v-model:value="formModel.email"
                    :placeholder="$t('auth.login.emailPlaceholder')"
                  />
                </n-form-item>
                
                <n-form-item
                  path="password"
                  :label="$t('auth.login.passwordLabel')"
                >
                  <n-input
                    v-model:value="formModel.password"
                    type="password"
                    show-password-on="click"
                    :placeholder="$t('auth.register.passwordPlaceholder')"
                  />
                </n-form-item>

                <n-form-item
                  path="confirmPassword"
                  :label="$t('auth.register.confirmPasswordLabel')"
                >
                  <n-input
                    v-model:value="formModel.confirmPassword"
                    type="password"
                    show-password-on="click"
                    :placeholder="$t('auth.register.confirmPasswordPlaceholder')"
                  />
                </n-form-item>

                <n-form-item
                  v-if="captchaEnabled"
                  :show-label="false"
                >
                  <altcha-widget
                    ref="captchaRef"
                    :challenge="captchaChallengeUrl"
                    :language="locale"
                    auto="onload"
                    display="standard"
                    @statechange="handleCaptchaStateChange"
                  />
                </n-form-item>

                <n-form-item :show-label="false">
                  <n-button
                    type="primary"
                    size="large"
                    block
                    :loading="loading"
                    @click="handleRegister"
                  >
                    {{ $t('auth.register.registerButton') }}
                  </n-button>
                </n-form-item>
              </n-form>

              <n-space
                justify="center"
                align="center"
                :size="2"
                vertical
              >
                <n-text depth="3">
                  {{ $t('auth.register.haveAccount') }}
                </n-text>
                <n-button
                  text
                  type="primary"
                  @click="goToLogin"
                >
                  {{ $t('auth.register.loginLink') }}
                </n-button>
              </n-space>
            </n-space>
          </n-card>
        </n-gi>
      </n-grid>
    </n-space>
  </n-layout>
</template>

<style scoped>
.honeypot {
  position: absolute;
  left: -10000px;
  width: 1px;
  height: 1px;
  overflow: hidden;
}
</style>
