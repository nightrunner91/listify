<script setup>
import {
  ref,
  computed,
  watch
} from 'vue'
import {
  NAlert,
  NSpace,
  NText,
  NSwitch,
  NInput,
  NButton,
  NInputGroup,
  NInputGroupLabel,
  useDialog,
  useMessage
} from 'naive-ui'
import { api } from '@/api/client'
import { useAuthStore } from '@/stores/auth.store'
import { useGridStore } from '@/stores/grid.store'
import { errorMessage } from '@/utils/error-message'
import { useI18n } from 'vue-i18n'

const { t } = useI18n()
const gridStore = useGridStore()
const authStore = useAuthStore()
const message = useMessage()
const dialog = useDialog()

const isUpdating = ref(false)
const visibilityUpdating = ref(false)

const user = computed(() => authStore.user)
const isPublic = computed(() => user.value?.isPublic ?? false)

const profileUrl = computed(() => {
  if (!user.value?.id) return ''
  const base = window.location.origin + '/cabinet/'
  const identifier = user.value.handle || user.value.id.substring(0, 8)
  return `${base}#/u/${identifier}`
})

const displayPrefix = computed(() => {
  const baseUrl = `${window.location.origin}/cabinet/#/u/`
  return gridStore.screenLargerThen('xl') ? baseUrl : '@'
})

const localHandle = ref('')
const handleStatus = ref('idle') // 'idle', 'checking', 'available', 'taken', 'error', 'invalid'
const handleMessage = ref('')
let debounceTimer = null

const handleRegex = /^[a-zA-Z0-9_-]+$/

const currentIdentifier = computed(() => user.value?.handle || user.value?.id?.substring(0, 8) || '')

watch(currentIdentifier, (value) => {
  localHandle.value = value
  handleStatus.value = 'idle'
  handleMessage.value = ''
}, { immediate: true })

function onHandleInput(value) {
  localHandle.value = value.toLowerCase().trim()
  handleStatus.value = 'checking'
  handleMessage.value = ''

  if (!localHandle.value) {
    handleStatus.value = 'idle'
    return
  }

  if (localHandle.value.length < 3 || localHandle.value.length > 30) {
    handleStatus.value = 'invalid'
    handleMessage.value = t('publicProfile.handleLength')
    return
  }

  if (!handleRegex.test(localHandle.value)) {
    handleStatus.value = 'invalid'
    handleMessage.value = t('publicProfile.handleInvalidChars')
    return
  }

  if (localHandle.value === user.value?.handle) {
    handleStatus.value = 'idle'
    return
  }

  clearTimeout(debounceTimer)
  debounceTimer = setTimeout(checkHandle, 500)
}

async function checkHandle() {
  try {
    const res = await api.get(`/public/check-handle/${localHandle.value}`)
    if (res.available) {
      handleStatus.value = 'available'
      handleMessage.value = t('publicProfile.handleAvailable')
    } else {
      handleStatus.value = 'taken'
      handleMessage.value = t('publicProfile.handleTaken')
    }
  } catch (e) {
    handleStatus.value = 'error'
    handleMessage.value = t('publicProfile.handleCheckError')
  }
}

const isSaveable = computed(() => (
  localHandle.value !== currentIdentifier.value &&
  handleStatus.value !== 'checking' &&
  handleStatus.value !== 'invalid' &&
  handleStatus.value !== 'taken'
))

async function saveHandle() {
  if (!isSaveable.value) return

  isUpdating.value = true
  try {
    const ok = await authStore.updateProfile({ handle: localHandle.value || null })
    if (ok) {
      message.success(t('publicProfile.handleSaved'))
      handleStatus.value = 'idle'
      handleMessage.value = ''
    } else {
      message.error(t('publicProfile.handleSaveError'))
    }
  } catch (e) {
    message.error(errorMessage(e, t, 'publicProfile.handleSaveError'))
  } finally {
    isUpdating.value = false
  }
}

const inputStatus = computed(() => {
  if (['error', 'invalid', 'taken'].includes(handleStatus.value)) return 'error'
  if (handleStatus.value === 'available') return 'success'
  return undefined
})

async function updateVisibility(newValue) {
  if (visibilityUpdating.value) return
  visibilityUpdating.value = true
  try {
    const ok = await authStore.updateProfile({ isPublic: newValue })
    if (ok) {
      message.success(newValue
        ? t('publicProfile.visibilityEnabled')
        : t('publicProfile.visibilityDisabled'))
    } else {
      message.error(t('publicProfile.visibilityError'))
    }
  } catch (e) {
    console.error('Failed to update visibility:', e)
    message.error(errorMessage(e, t, 'publicProfile.visibilityError'))
  } finally {
    visibilityUpdating.value = false
  }
}

function requestVisibilityChange(newValue) {
  if (visibilityUpdating.value || newValue === isPublic.value) return
  dialog.warning({
    title: newValue
      ? t('publicProfile.visibilityEnableTitle')
      : t('publicProfile.visibilityDisableTitle'),
    content: newValue
      ? t('publicProfile.visibilityEnableConfirm')
      : t('publicProfile.visibilityDisableConfirm'),
    positiveText: newValue
      ? t('publicProfile.visibilityEnableAction')
      : t('publicProfile.visibilityDisableAction'),
    negativeText: t('common.cancel'),
    onPositiveClick: () => updateVisibility(newValue),
  })
}
</script>

<template>
  <n-space
    vertical
    :size="24"
  >
    <!-- begin::Visibility Toggle -->
    <n-space
      align="center"
      justify="space-between"
      :wrap-item="false"
    >
      <n-space
        vertical
        :size="0"
        class="lh-1"
      >
        <n-text class="font-weight-500">
          {{ t('publicProfile.visibilityLabel') }}
        </n-text>
        <n-text
          depth="3"
          class="fz-12"
        >
          {{ isPublic ? t('publicProfile.visibilityOn') : t('publicProfile.visibilityOff') }}
        </n-text>
      </n-space>
      <n-switch
        :value="isPublic"
        :loading="visibilityUpdating"
        @update:value="requestVisibilityChange"
      />
    </n-space>
    <!-- end::Visibility Toggle -->

    <!-- begin::Handle Input Group -->
    <n-space
      v-if="isPublic"
      vertical
      :size="6"
    >
      <n-input-group>
        <n-input-group-label class="fz-12">
          {{ displayPrefix }}
        </n-input-group-label>
        <n-input
          :value="localHandle"
          :status="inputStatus"
          :loading="handleStatus === 'checking'"
          :placeholder="t('publicProfile.handlePlaceholder')"
          @update:value="onHandleInput"
          @keyup.enter="saveHandle"
        />
        <n-button
          type="primary"
          :disabled="!isSaveable"
          :loading="isUpdating"
          @click="saveHandle"
        >
          {{ t('publicProfile.save') }}
        </n-button>
      </n-input-group>
      <n-text
        v-if="handleMessage"
        :type="handleStatus === 'available' ? 'success' : 'error'"
        class="fz-12"
      >
        {{ handleMessage }}
      </n-text>
    </n-space>
    <!-- end::Handle Input Group -->

    <!-- begin::Profile URL -->
    <n-alert
      v-if="isPublic"
      type="info"
      :bordered="false"
    >
      <a
        :href="profileUrl"
        target="_blank"
        rel="noopener noreferrer"
        class="profile-url-link"
      >
        {{ profileUrl }}
      </a>
    </n-alert>
    <!-- end::Profile URL -->
  </n-space>
</template>

<style scoped>
.profile-url-link {
  color: var(--n-primary-color);
  font-size: 13px;
  line-height: 1.4;
  overflow-wrap: anywhere;
  text-decoration: none;
}

.profile-url-link:hover {
  text-decoration: underline;
}

.profile-url-link:focus-visible {
  outline: 2px solid var(--n-primary-color);
  outline-offset: 2px;
  border-radius: 3px;
}
</style>
