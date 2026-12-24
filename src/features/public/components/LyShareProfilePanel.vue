<script setup>
import {
  ref,
  computed,
  watch
} from 'vue'
import {
  NSpace,
  NText,
  NSwitch,
  NInput,
  NButton,
  NInputGroup,
  NInputGroupLabel,
  useMessage
} from 'naive-ui'
import {
  PhCopySimple as CopyIcon,
  PhArrowSquareOut as OpenIcon
} from 'phosphor-vue'
import { api } from '@/api/client'
import { useAuthStore } from '@/stores/auth.store'
import { useGridStore } from '@/stores/grid.store'
import { useI18n } from 'vue-i18n'

const { t } = useI18n()
const gridStore = useGridStore()
const authStore = useAuthStore()
const message = useMessage()

const isUpdating = ref(false)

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
    message.error(e.message || t('publicProfile.handleSaveError'))
  } finally {
    isUpdating.value = false
  }
}

const inputStatus = computed(() => {
  if (['error', 'invalid', 'taken'].includes(handleStatus.value)) return 'error'
  if (handleStatus.value === 'available') return 'success'
  return undefined
})

async function toggleVisibility(newValue) {
  if (isUpdating.value) return
  isUpdating.value = true
  try {
    await authStore.updateProfile({ isPublic: newValue })
  } catch (e) {
    console.error('Failed to update visibility:', e)
  } finally {
    isUpdating.value = false
  }
}

async function copyLink() {
  try {
    await navigator.clipboard.writeText(profileUrl.value)
    message.success(t('publicProfile.copied'))
  } catch (e) {
    console.error('Failed to copy:', e)
  }
}

function openProfile() {
  window.open(profileUrl.value, '_blank', 'noopener,noreferrer')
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
        :loading="isUpdating"
        @update:value="toggleVisibility"
      />
    </n-space>
    <!-- end::Visibility Toggle -->

    <!-- begin::Handle Input Group -->
    <n-space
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
          :disabled="!isPublic"
          @update:value="onHandleInput"
          @keyup.enter="saveHandle"
        />
        <n-button
          type="primary"
          :disabled="!isSaveable || !isPublic"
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
    <n-space
      vertical
      :size="6"
    >
      <n-text
        depth="3"
        class="fz-12 font-weight-600 letter-spacing-1"
      >
        {{ t('publicProfile.publicUrlLabel') }}
      </n-text>
      <n-space
        align="center"
        :size="8"
        :wrap-item="false"
      >
        <n-input
          :value="profileUrl"
          readonly
          size="small"
          class="profile-url-input"
        />
        <n-button
          text
          type="primary"
          size="small"
          :disabled="!isPublic"
          :title="t('publicProfile.copyLink')"
          @click="copyLink"
        >
          <template #icon>
            <copy-icon />
          </template>
        </n-button>
        <n-button
          text
          type="primary"
          size="small"
          :disabled="!isPublic"
          :title="t('publicProfile.viewPublicProfile')"
          @click="openProfile"
        >
          <template #icon>
            <open-icon />
          </template>
        </n-button>
      </n-space>
    </n-space>
    <!-- end::Profile URL -->
  </n-space>
</template>

<style scoped>
.profile-url-input {
  flex: 1;
  min-width: 0;
}
</style>
