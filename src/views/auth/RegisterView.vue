<script setup>
import {
  computed, nextTick, onMounted, ref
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
  useThemeVars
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
import { getContrastTextColor } from '@/utils/color'
import { errorMessage } from '@/utils/error-message'
import { isPasswordTooLong } from '@/utils/password'
import LyAuthShell from '@/features/auth/components/ly-auth-shell/LyAuthShell.vue'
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
const themeVars = useThemeVars()
const {
  t, locale
} = useI18n()

const loading = ref(false)
const formRef = ref(null)
const captchaEnabled = ref(false)
const captchaPayload = ref('')
const captchaRef = ref(null)
const captchaChallengeUrl = `${getApiBaseUrl()}/auth/captcha/challenge`

const captchaThemeStyle = computed(() => {
  const vars = themeVars.value
  const primaryInk = getContrastTextColor(vars.primaryColor)
  return {
    colorScheme: themeStore.currentTheme ? 'dark' : 'light',
    '--altcha-color-base': vars.inputColor,
    '--altcha-color-base-content': vars.textColor2,
    '--altcha-color-primary': vars.primaryColor,
    '--altcha-color-primary-content': primaryInk,
    '--altcha-color-success': vars.primaryColor,
    '--altcha-color-success-content': primaryInk,
    '--altcha-color-neutral': vars.borderColor,
    '--altcha-color-neutral-content': vars.textColor3,
    '--altcha-border-color': vars.borderColor,
    '--altcha-checkbox-border-color': vars.borderColor,
  }
})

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
  password: [
    {
      required: true,
      message: t('validation.passwordRequired'),
      trigger: 'blur',
      min: 8
    },
    {
      trigger: 'blur',
      validator: (rule, value) => {
        if (value && isPasswordTooLong(value)) return new Error(t('validation.passwordTooLong'))
        return true
      }
    }
  ],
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
        message.error(errorMessage(error, t, 'auth.register.errorMessage'))
        if (captchaEnabled.value) resetCaptcha()
      } finally {
        loading.value = false
      }
    }
  })
}
</script>

<template>
  <ly-auth-shell>
    <n-card
      size="huge"
      class="auth-card"
    >
      <n-space
        vertical
        :size="40"
      >
        <n-space
          vertical
          align="center"
          :size="4"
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
              {{ t('auth.register.websiteLabel') }}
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
              class="captcha-widget"
              :style="captchaThemeStyle"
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
          :size="4"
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
  </ly-auth-shell>
</template>

<style scoped>
.captcha-widget {
  display: block;
  width: 100%;
  --altcha-max-width: 100%;
}

.honeypot {
  position: absolute;
  left: -10000px;
  width: 1px;
  height: 1px;
  overflow: hidden;
}
</style>
