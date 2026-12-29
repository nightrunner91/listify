<script setup>
import {
  onMounted, ref 
} from 'vue'
import { useI18n } from 'vue-i18n'
import { useRouter } from 'vue-router'
import {
  useMessage,
  NSpace,
  NSpin,
  NText
} from 'naive-ui'
import { useAuthStore } from '@/stores/auth.store'
import { useRecordsStore } from '@/stores/records.store'
import { useThemeStore } from '@/stores/theme.store'
import { errorMessage } from '@/utils/error-message'
import LyAuthShell from '@/features/auth/components/ly-auth-shell/LyAuthShell.vue'
import {
  consumeRedirect,
  peekRedirect,
  sanitizeRedirect
} from '@/features/auth/redirect.js'

const router = useRouter()
const message = useMessage()
const authStore = useAuthStore()
const recordsStore = useRecordsStore()
const themeStore = useThemeStore()
const { t } = useI18n()

const failed = ref(false)

onMounted(async () => {
  const code = router.currentRoute.value.query.code
  const redirectToLogin = () => {
    const stored = sanitizeRedirect(peekRedirect('/'), '')
    if (stored && stored !== '/') {
      router.replace({
        path: '/login',
        query: { redirect: stored } 
      })
    } else {
      router.replace('/login')
    }
  }

  if (typeof code !== 'string' || !code) {
    message.error(t('auth.login.errorMessage'))
    redirectToLogin()
    return
  }

  try {
    await authStore.exchangeGoogleCode(code)
    await Promise.all([
      recordsStore.restoreRecords(),
      themeStore.restoreTheme(),
    ])
    message.success(t('auth.login.successMessage'))
    router.replace(consumeRedirect('/'))
  } catch (error) {
    failed.value = true
    message.error(errorMessage(error, t, 'auth.login.errorMessage'))
    redirectToLogin()
  }
})
</script>

<template>
  <ly-auth-shell>
    <n-space
      vertical
      justify="center"
      align="center"
      :size="16"
    >
      <n-spin
        v-if="!failed"
        size="large"
      />
      <n-text depth="3">
        {{ $t('auth.login.oauthProcessing') }}
      </n-text>
    </n-space>
  </ly-auth-shell>
</template>
