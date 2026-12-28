<script setup>
import {
  ref,
  computed
} from 'vue'
import {
  NAvatar,
  NSpace,
  NText,
  NButton,
  NIcon,
  NPopover,
  NDivider
} from 'naive-ui'
import LogoutIcon from 'phosphor-vue/dist/esm/components/PhSignOut.vue.js'
import SettingsIcon from 'phosphor-vue/dist/esm/components/PhGearSix.vue.js'
import { useAuthStore } from '@/stores/auth.store'
import {
  avatarInitials,
  avatarUrl as buildAvatarUrl,
} from '@/utils/avatar'
import { useRouter } from 'vue-router'
import { useI18n } from 'vue-i18n'

const { t } = useI18n()
const authStore = useAuthStore()
const router = useRouter()

const showPopover = ref(false)
const user = computed(() => authStore.user)

/** Computed avatar URL from user profile settings */
const avatarUrl = computed(() => buildAvatarUrl(user.value))
const avatarFallback = computed(() => avatarInitials(user.value))

function goToSettings() {
  showPopover.value = false
  router.push('/settings/profile')
}

async function handleLogout() {
  showPopover.value = false
  await authStore.logout()
  router.push('/login')
}
</script>

<template>
  <n-space
    v-if="user"
    :wrap-item="false"
    align="center"
    class="ml-2"
  >
    <n-popover
      v-model:show="showPopover"
      trigger="click"
      placement="bottom-end"
      :show-arrow="false"
      :padding="0"
      class="p-0"
    >
      <template #trigger>
        <n-avatar
          round
          :size="32"
          :src="avatarUrl"
          :img-props="{ alt: user.username || '' }"
          class="cursor-pointer"
        >
          <template #fallback>
            <span class="d-flex align-items-center justify-content-center w-100 h-100">
              {{ avatarFallback }}
            </span>
          </template>
        </n-avatar>
      </template>

      <div class="w-300 no-overflow rounded-small">
        <!-- begin::User Info -->
        <n-space
          align="center"
          :size="12"
          :wrap-item="false"
          class="p-4"
        >
          <n-avatar
            round
            :size="48"
            :src="avatarUrl"
            :img-props="{ alt: user.username || '' }"
          >
            <template #fallback>
              <span class="d-flex align-items-center justify-content-center w-100 h-100">
                {{ avatarFallback }}
              </span>
            </template>
          </n-avatar>
          <n-space
            vertical
            :size="0"
            :wrap-item="false"
          >
            <n-text class="font-weight-500">
              {{ user.username || t('publicProfile.defaultUsername') }}
            </n-text>
            <n-text
              depth="3"
              class="fz-12"
            >
              {{ user.email }}
            </n-text>
          </n-space>
        </n-space>
        <!-- end::User Info -->

        <n-divider class="my-0" />

        <!-- begin::Actions -->
        <n-space
          vertical
          size="small"
          :wrap-item="false"
          class="p-2"
        >
          <n-button
            quaternary
            size="small"
            class="justify-content-start"
            @click="goToSettings"
          >
            <template #icon>
              <n-icon :component="SettingsIcon" />
            </template>
            {{ t('settings.title') }}
          </n-button>
          <n-button
            quaternary
            type="error"
            size="small"
            class="justify-content-start"
            @click="handleLogout"
          >
            <template #icon>
              <n-icon :component="LogoutIcon" />
            </template>
            {{ t('userProfile.logout') }}
          </n-button>
        </n-space>
        <!-- end::Actions -->
      </div>
    </n-popover>
  </n-space>
</template>
