<script setup>
import {
  ref,
  reactive,
  computed,
  watch,
  onMounted,
  onBeforeUnmount
} from 'vue'
import { onBeforeRouteLeave } from 'vue-router'
import {
  NCard,
  NSpace,
  NText,
  NInput,
  NColorPicker,
  NDivider,
  NButton,
  NModal,
  useMessage
} from 'naive-ui'
import { useI18n } from 'vue-i18n'
import { useAuthStore } from '@/stores/auth.store'
import {
  CATEGORIES, useRecordsStore 
} from '@/stores/records.store'
import { errorMessage } from '@/utils/error-message'
import LyProfileHero from '@/features/public/components/LyProfileHero.vue'
import LyShareProfile from '@/features/public/components/LyShareProfile.vue'
import LyAvatarPicker from '@/components/layout/ly-header/LyAvatarPicker.vue'

const { t } = useI18n()
const authStore = useAuthStore()
const recordsStore = useRecordsStore()
const message = useMessage()

const user = computed(() => authStore.user)
const showAvatarPicker = ref(false)
const showCoverPicker = ref(false)
const showNameModal = ref(false)
const showSavedNotice = ref(false)
const nameDraft = ref('')
const saving = ref(false)
const leaveDialogVisible = ref(false)

let pendingLeave = null
let savedNoticeTimer = null

function normalizeAvatarOptions(options = {}) {
  const rotate = Number(options.rotate ?? 0)
  const scale = Number(options.scale ?? 100)
  return {
    flip: Boolean(options.flip),
    rotate: Number.isFinite(rotate) ? rotate : 0,
    scale: Number.isFinite(scale) ? scale : 100,
  }
}

function snapshotFromUser(value) {
  return {
    username: value?.username || '',
    backgroundColor: value?.backgroundColor || '',
    avatarStyle: value?.avatarStyle || '',
    avatarSeed: value?.avatarSeed || '',
    avatarOptions: normalizeAvatarOptions(value?.avatarOptions),
  }
}

function cloneSnapshot(snapshot) {
  return {
    ...snapshot,
    avatarOptions: { ...snapshot.avatarOptions },
  }
}

function avatarOptionsEqual(a, b) {
  return (
    a.flip === b.flip &&
    a.rotate === b.rotate &&
    a.scale === b.scale
  )
}

const initial = ref(snapshotFromUser(user.value))
const draft = reactive(cloneSnapshot(initial.value))

const changes = computed(() => {
  const payload = {}
  const username = draft.username.trim()

  if (username !== initial.value.username.trim()) {
    payload.username = username
  }
  if (draft.backgroundColor !== initial.value.backgroundColor) {
    payload.backgroundColor = draft.backgroundColor
  }
  if (
    draft.avatarStyle !== initial.value.avatarStyle ||
    draft.avatarSeed !== initial.value.avatarSeed ||
    !avatarOptionsEqual(draft.avatarOptions, initial.value.avatarOptions)
  ) {
    payload.avatarStyle = draft.avatarStyle
    payload.avatarSeed = draft.avatarSeed
    payload.avatarOptions = { ...draft.avatarOptions }
  }

  return payload
})

const isDirty = computed(() => Object.keys(changes.value).length > 0)
const usernameError = computed(() => (
  draft.username.trim() ? '' : t('settings.profile.usernameRequired')
))
const nameError = computed(() => (
  nameDraft.value.trim() ? '' : t('settings.profile.usernameRequired')
))
const canSave = computed(() => (
  isDirty.value &&
  !usernameError.value &&
  !saving.value
))

const previewUser = computed(() => ({
  ...user.value,
  username: draft.username.trim() || user.value?.username || '',
  backgroundColor: draft.backgroundColor || user.value?.backgroundColor || '',
  avatarStyle: draft.avatarStyle || user.value?.avatarStyle,
  avatarSeed: draft.avatarSeed || user.value?.avatarSeed,
  avatarOptions: { ...draft.avatarOptions },
}))

const previewChips = computed(() => {
  const chips = []
  const records = recordsStore.records || {}
  const publicCategorySet = new Set(user.value?.publicCategories ?? [])
  const visibleCategories = CATEGORIES.filter(category => publicCategorySet.has(category))
  const totalRecords = visibleCategories.reduce((sum, category) => (
    sum + (records[category]?.length || 0)
  ), 0)
  const filledCategories = visibleCategories.filter(category => (
    (records[category]?.length || 0) > 0
  )).length
  const publicLists = recordsStore.customLists.filter(list => (
    list.isPublic && (list.records?.length || 0) > 0
  )).length

  if (totalRecords > 0) {
    chips.push(t('publicProfile.records', { count: totalRecords }))
  }
  if (filledCategories > 0) {
    chips.push(t('publicProfile.categoriesCount', { count: filledCategories }))
  }
  if (publicLists > 0) {
    chips.push(t('publicProfile.listsCount', { count: publicLists }))
  }

  return chips
})

function applySnapshot(snapshot) {
  draft.username = snapshot.username
  draft.backgroundColor = snapshot.backgroundColor
  draft.avatarStyle = snapshot.avatarStyle
  draft.avatarSeed = snapshot.avatarSeed
  draft.avatarOptions = { ...snapshot.avatarOptions }
}

watch(user, (next) => {
  if (!next) return
  const nextSnapshot = snapshotFromUser(next)
  if (isDirty.value) return
  initial.value = nextSnapshot
  applySnapshot(nextSnapshot)
}, { deep: true })

function updateCoverColor(color) {
  if (typeof color === 'string') {
    draft.backgroundColor = color
  }
}

function handleAvatarUpdate(payload) {
  draft.avatarStyle = payload.avatarStyle
  draft.avatarSeed = payload.avatarSeed
  draft.avatarOptions = { ...payload.avatarOptions }
}

function openNameModal() {
  nameDraft.value = draft.username
  showNameModal.value = true
}

function applyName() {
  const name = nameDraft.value.trim()
  if (!name) return
  draft.username = name
  showNameModal.value = false
}

function discardChanges() {
  if (saving.value) return
  applySnapshot(cloneSnapshot(initial.value))
}

function flashSavedNotice() {
  showSavedNotice.value = true
  clearTimeout(savedNoticeTimer)
  savedNoticeTimer = setTimeout(() => {
    showSavedNotice.value = false
    savedNoticeTimer = null
  }, 1000)
}

async function saveChanges() {
  if (!canSave.value) return false

  saving.value = true
  try {
    const ok = await authStore.updateProfile({ ...changes.value })
    if (!ok) {
      message.error(t('settings.profile.saveError'))
      return false
    }

    const nextSnapshot = snapshotFromUser(authStore.user)
    initial.value = nextSnapshot
    applySnapshot(nextSnapshot)
    message.success(t('settings.profile.saved'))
    flashSavedNotice()
    return true
  } catch (error) {
    console.error('Failed to update profile:', error)
    message.error(errorMessage(error, t, 'settings.profile.saveError'))
    return false
  } finally {
    saving.value = false
  }
}

onBeforeRouteLeave((to, from, next) => {
  if (!isDirty.value || saving.value) {
    next()
    return
  }
  pendingLeave = next
  leaveDialogVisible.value = true
})

function cancelPendingLeave() {
  const next = pendingLeave
  pendingLeave = null
  leaveDialogVisible.value = false
  if (next) next(false)
}

function discardAndLeave() {
  if (saving.value) return
  applySnapshot(cloneSnapshot(initial.value))
  const next = pendingLeave
  pendingLeave = null
  leaveDialogVisible.value = false
  if (next) next()
}

async function saveAndLeave() {
  if (!pendingLeave) return
  const ok = await saveChanges()
  if (!ok) return

  const next = pendingLeave
  pendingLeave = null
  leaveDialogVisible.value = false
  if (next) next()
}

function handleLeaveModalShow(visible) {
  if (!visible && pendingLeave) {
    cancelPendingLeave()
    return
  }
  leaveDialogVisible.value = visible
}

function handleBeforeUnload(event) {
  if (!isDirty.value) return
  event.preventDefault()
  event.returnValue = ''
}

onMounted(() => {
  window.addEventListener('beforeunload', handleBeforeUnload)
})

onBeforeUnmount(() => {
  window.removeEventListener('beforeunload', handleBeforeUnload)
  clearTimeout(savedNoticeTimer)
})
</script>

<template>
  <n-card
    :title="t('settings.profile.title')"
    size="medium"
  >
    <n-space
      vertical
      :size="24"
    >
      <!-- begin::Appearance -->
      <n-space
        vertical
        :size="12"
      >
        <n-text
          depth="3"
          class="fz-12 font-weight-600 letter-spacing-1 profile-section-title"
        >
          {{ t('settings.profile.appearanceTitle') }}
        </n-text>

        <div class="profile-preview">
          <ly-profile-hero
            :user="previewUser"
            :chips="previewChips"
            name-tag="div"
            editable
            @edit-cover="showCoverPicker = true"
            @edit-avatar="showAvatarPicker = true"
            @edit-name="openNameModal"
          />
          <n-color-picker
            :value="draft.backgroundColor"
            :show="showCoverPicker"
            :show-alpha="false"
            :modes="['hex']"
            placement="bottom-end"
            class="profile-cover-picker"
            @update:show="showCoverPicker = $event"
            @update:value="updateCoverColor"
          />
        </div>

        <div class="profile-meta">
          <div
            class="profile-status"
            aria-live="polite"
          >
            <transition name="profile-status">
              <n-text
                v-if="showSavedNotice"
                key="saved"
                type="success"
                class="fz-12"
              >
                {{ t('settings.profile.savedInline') }}
              </n-text>
              <n-text
                v-else
                key="hint"
                depth="3"
                class="fz-12"
              >
                {{ t('settings.profile.appearanceHint') }}
              </n-text>
            </transition>
          </div>
          <n-space
            :size="8"
            :wrap-item="false"
            class="profile-meta__buttons"
          >
            <n-button
              secondary
              :disabled="!isDirty || saving"
              @click="discardChanges"
            >
              {{ t('settings.profile.discard') }}
            </n-button>
            <n-button
              type="primary"
              :disabled="!canSave"
              :loading="saving"
              @click="saveChanges"
            >
              {{ t('settings.profile.save') }}
            </n-button>
          </n-space>
        </div>
      </n-space>
      <!-- end::Appearance -->

      <n-divider class="my-0" />

      <!-- begin::Public profile -->
      <ly-share-profile variant="inline" />
      <!-- end::Public profile -->
    </n-space>
  </n-card>

  <ly-avatar-picker
    v-model:show="showAvatarPicker"
    :current-style="draft.avatarStyle"
    :current-seed="draft.avatarSeed"
    :current-options="draft.avatarOptions"
    :cover-color="previewUser.backgroundColor"
    @update="handleAvatarUpdate"
  />

  <n-modal
    :show="showNameModal"
    preset="card"
    :title="t('settings.profile.nameModalTitle')"
    :style="{ width: '420px', maxWidth: 'calc(100vw - 32px)' }"
    @update:show="showNameModal = $event"
  >
    <n-space vertical :size="16">
      <n-input
        v-model:value="nameDraft"
        :placeholder="t('settings.profile.namePlaceholder')"
        :status="nameError ? 'error' : undefined"
        maxlength="255"
        autofocus
        @keyup.enter="applyName"
      />
      <n-text
        v-if="nameError"
        type="error"
        class="fz-12"
      >
        {{ nameError }}
      </n-text>
      <n-space
        justify="end"
        :size="8"
      >
        <n-button
          secondary
          @click="showNameModal = false"
        >
          {{ t('common.cancel') }}
        </n-button>
        <n-button
          type="primary"
          :disabled="!!nameError"
          @click="applyName"
        >
          {{ t('settings.profile.apply') }}
        </n-button>
      </n-space>
    </n-space>
  </n-modal>

  <n-modal
    :show="leaveDialogVisible"
    preset="card"
    :title="t('settings.profile.leaveTitle')"
    :closable="!saving"
    :mask-closable="false"
    :close-on-esc="!saving"
    :style="{ width: '440px', maxWidth: 'calc(100vw - 32px)' }"
    @update:show="handleLeaveModalShow"
  >
    <n-space vertical :size="20">
      <n-text depth="3">
        {{ t('settings.profile.leaveContent') }}
      </n-text>
      <n-space
        justify="end"
        :size="8"
      >
        <n-button
          secondary
          :disabled="saving"
          @click="cancelPendingLeave"
        >
          {{ t('settings.profile.leaveStay') }}
        </n-button>
        <n-button
          secondary
          type="error"
          :disabled="saving"
          @click="discardAndLeave"
        >
          {{ t('settings.profile.leaveDiscard') }}
        </n-button>
        <n-button
          type="primary"
          :loading="saving"
          @click="saveAndLeave"
        >
          {{ t('settings.profile.leaveSave') }}
        </n-button>
      </n-space>
    </n-space>
  </n-modal>
</template>

<style scoped lang="scss">
.profile-preview {
  position: relative;
  overflow: hidden;
  border: 1px solid var(--n-border-color);
  border-radius: 6px;
}

.profile-cover-picker {
  position: absolute;
  top: 12px;
  right: 12px;
  z-index: 3;
  pointer-events: none;

  :deep(.n-color-picker-trigger) {
    visibility: hidden;
    pointer-events: none;
  }
}

.profile-section-title {
  text-transform: uppercase;
}

.profile-meta {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 12px 16px;
}

.profile-status {
  display: inline-grid;
  align-items: center;

  > * {
    grid-area: 1 / 1;
  }
}

.profile-status-enter-active,
.profile-status-leave-active {
  transition:
    opacity 0.2s ease,
    transform 0.2s ease;
}

.profile-status-enter-from {
  opacity: 0;
  transform: translateY(4px);
}

.profile-status-leave-to {
  opacity: 0;
  transform: translateY(-4px);
}

@media (max-width: 640px) {
  .profile-meta {
    align-items: stretch;
    flex-direction: column;

    &__buttons {
      width: 100%;

      :deep(.n-button) {
        flex: 1;
      }
    }
  }
}
</style>
