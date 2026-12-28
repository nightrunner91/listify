<script setup>
import {
  onMounted, ref 
} from 'vue'
import { useI18n } from 'vue-i18n'
import {
  useRoute,
  useRouter
} from 'vue-router'
import { PhGoogleLogo } from 'phosphor-vue'
import {
  useMessage,
  NCard,
  NDivider,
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
import { useAuthStore } from '@/stores/auth.store'
import { useRecordsStore } from '@/stores/records.store'
import { useThemeStore } from '@/stores/theme.store'
import {
  consumeRedirect,
  peekRedirect,
  rememberRedirect,
  sanitizeRedirect
} from '@/features/auth/redirect.js'

const router = useRouter()
const route = useRoute()
const message = useMessage()
const authStore = useAuthStore()
const recordsStore = useRecordsStore()
const themeStore = useThemeStore()
const { t } = useI18n()

const loading = ref(false)
const formRef = ref(null)
const googleEnabled = ref(false)

const formModel = ref({
  email: '',
  password: ''
})

function currentRedirectTarget() {
  const queryTarget = sanitizeRedirect(route.query.redirect, '')
  return queryTarget || peekRedirect('/')
}

function goToRegister() {
  const target = currentRedirectTarget()
  if (target && target !== '/') {
    router.push({
      path: '/register',
      query: { redirect: target } 
    })
  } else {
    router.push('/register')
  }
}

onMounted(async () => {
  const query = router.currentRoute.value.query
  if (query.oauthError) {
    message.error(t('auth.login.errorMessage'))
    const redirect = sanitizeRedirect(query.redirect, '')
    router.replace({
      path: '/login',
      query: redirect ? { redirect } : {},
    })
  }
  const providers = await authStore.fetchAuthProviders()
  googleEnabled.value = Boolean(providers?.google)
})

function handleGoogleLogin() {
  loading.value = true
  rememberRedirect(currentRedirectTarget())
  authStore.loginWithGoogle()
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
    trigger: 'blur'
  }
}

async function handleLogin() {
  formRef.value?.validate(async (errors) => {
    if (!errors) {
      loading.value = true
      try {
        const queryTarget = sanitizeRedirect(route.query.redirect, '')
        await authStore.login(formModel.value.email, formModel.value.password)
        await Promise.all([
          recordsStore.restoreRecords(),
          themeStore.restoreTheme(),
        ])
        message.success(t('auth.login.successMessage'))
        const storedTarget = consumeRedirect('/')
        router.replace(queryTarget || storedTarget)
      } catch (error) {
        message.error(error.message || t('auth.login.errorMessage'))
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
            class="min-w-500"
            content-class="p-14"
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
                  {{ $t('auth.login.title') }}
                </n-h3>
                <n-text depth="3">
                  {{ $t('auth.login.subtitle') }}
                </n-text>
              </n-space>

              <n-space
                vertical
                :size="16"
                class="login-form-stack"
              >
                <n-form
                  ref="formRef"
                  :model="formModel"
                  :rules="rules"
                  size="large"
                  @keyup.enter="handleLogin"
                >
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
                      :placeholder="$t('auth.login.passwordPlaceholder')"
                    />
                  </n-form-item>

                  <n-form-item :show-label="false">
                    <n-button
                      type="primary"
                      size="large"
                      block
                      :loading="loading"
                      @click="handleLogin"
                    >
                      {{ $t('auth.login.loginButton') }}
                    </n-button>
                  </n-form-item>
                </n-form>

                <template v-if="googleEnabled">
                  <n-divider class="login-divider">
                    {{ $t('auth.login.orDivider') }}
                  </n-divider>
                  <n-button
                    size="large"
                    block
                    :disabled="loading"
                    @click="handleGoogleLogin"
                  >
                    <template #icon>
                      <ph-google-logo />
                    </template>
                    {{ $t('auth.login.continueWithGoogle') }}
                  </n-button>
                </template>
              </n-space>

              <n-space
                vertical
                justify="center"
                align="center"
                :size="2"
              >
                <n-text depth="3">
                  {{ $t('auth.login.noAccount') }}
                </n-text>
                <n-button
                  text
                  type="primary"
                  @click="goToRegister"
                >
                  {{ $t('auth.login.registerLink') }}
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
.login-form-stack {
  width: 100%;
}

.login-divider {
  margin: 0;
}
</style>
