<script setup>
import {
  ref,
  computed,
  watch
} from 'vue'
import {
  NCard,
  NSpace,
  NText,
  NInput,
  NColorPicker,
  NDivider,
  NAvatar,
  useMessage
} from 'naive-ui'
import { useI18n } from 'vue-i18n'
import { useAuthStore } from '@/stores/auth.store'
import { avatarUrl } from '@/utils/avatar'
import LyAvatarPicker from '@/components/layout/ly-header/LyAvatarPicker.vue'

const { t } = useI18n()
const authStore = useAuthStore()
const message = useMessage()

const user = computed(() => authStore.user)
const username = ref(user.value?.username || '')
const showAvatarPicker = ref(false)

watch(() => user.value?.username, (value) => {
  if (value !== undefined) username.value = value || ''
})

async function saveUsername() {
  const next = username.value.trim()
  if (!next) {
    username.value = user.value?.username || ''
    return
  }
  if (next === user.value?.username) return

  const ok = await authStore.updateProfile({ username: next })
  if (ok) message.success(t('settings.profile.saved'))
  else message.error(t('settings.profile.saveError'))
}

async function updateCoverColor(color) {
  if (!color || color === user.value?.backgroundColor) return
  const ok = await authStore.updateProfile({ backgroundColor: color })
  if (!ok) message.error(t('settings.profile.saveError'))
}

async function updateAvatar(payload) {
  const ok = await authStore.updateProfile(payload)
  if (ok) message.success(t('settings.profile.saved'))
  else message.error(t('settings.profile.saveError'))
}
</script>

<template>
  <n-card
    :title="t('settings.profile.title')"
    size="small"
  >
    <n-space
      vertical
      :size="24"
    >
      <!-- begin::Avatar & cover -->
      <n-space
        vertical
        :size="12"
      >
        <n-text
          depth="3"
          class="fz-12 font-weight-600 letter-spacing-1"
        >
          {{ t('settings.profile.appearanceTitle') }}
        </n-text>
        <div class="profile-appearance">
          <n-color-picker
            :value="user?.backgroundColor"
            :show-alpha="false"
            :modes="['hex']"
            placement="bottom-start"
            class="profile-appearance__picker"
            :title="t('settings.profile.coverColor')"
            @update:value="updateCoverColor"
          >
            <template #label />
          </n-color-picker>
          <button
            type="button"
            class="profile-appearance__avatar"
            :aria-label="t('avatarPicker.modalTitle')"
            @click="showAvatarPicker = true"
          >
            <n-avatar
              round
              :size="88"
              :src="avatarUrl(user)"
              :style="{ border: '3px solid var(--n-color)', background: 'var(--n-color)' }"
            />
          </button>
        </div>
      </n-space>
      <!-- end::Avatar & cover -->

      <n-divider class="my-0" />

      <!-- begin::Name & email -->
      <n-space
        vertical
        :size="16"
      >
        <n-space
          vertical
          :size="6"
        >
          <n-text
            depth="3"
            class="fz-12 font-weight-600 letter-spacing-1"
          >
            {{ t('settings.profile.username') }}
          </n-text>
          <n-input
            v-model:value="username"
            :placeholder="t('settings.profile.usernamePlaceholder')"
            maxlength="255"
            @blur="saveUsername"
            @keyup.enter="saveUsername"
          />
        </n-space>
        <n-space
          vertical
          :size="6"
        >
          <n-text
            depth="3"
            class="fz-12 font-weight-600 letter-spacing-1"
          >
            {{ t('settings.profile.email') }}
          </n-text>
          <n-input
            :value="user?.email"
            disabled
          />
        </n-space>
      </n-space>
      <!-- end::Name & email -->
    </n-space>
  </n-card>

  <ly-avatar-picker
    v-model:show="showAvatarPicker"
    :current-style="user?.avatarStyle"
    :current-seed="user?.avatarSeed"
    :current-options="user?.avatarOptions"
    @update="updateAvatar"
  />
</template>

<style scoped lang="scss">
.profile-appearance {
  position: relative;
  margin-bottom: 36px;

  &__picker {
    display: block;
    width: 100%;
    height: 112px;

    :deep(.n-color-picker-trigger) {
      height: 112px;
      padding: 0;
      border: none;
      border-radius: 8px;
      box-shadow: none;
    }

    :deep(.n-color-picker-trigger__fill) {
      position: absolute;
      inset: 0;
      border-radius: 8px;
      overflow: hidden;
    }
  }

  &__avatar {
    position: absolute;
    left: 20px;
    bottom: -32px;
    padding: 0;
    border: none;
    border-radius: 50%;
    background: transparent;
    cursor: pointer;
    box-shadow: 0 2px 8px rgba(0, 0, 0, 0.15);

    &:focus-visible {
      outline: 2px solid var(--n-primary-color);
      outline-offset: 2px;
    }
  }
}
</style>
