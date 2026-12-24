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
import {
  PhSignOut as LogoutIcon,
  PhGearSix as SettingsIcon
} from 'phosphor-vue'
import { useAuthStore } from '@/stores/auth.store'
import { useRouter } from 'vue-router'
import { useI18n } from 'vue-i18n'

const { t } = useI18n()
const authStore = useAuthStore()
const router = useRouter()

const showPopover = ref(false)
const user = computed(() => authStore.user)

/** Computed avatar URL from user profile settings */
const avatarUrl = computed(() => {
  const style = user.value?.avatarStyle || 'adventurer-neutral'
  const seed = user.value?.avatarSeed || 'default'
  const options = user.value?.avatarOptions || {}

  const query = new URLSearchParams({
    seed,
    flip: (options.flip ?? false).toString(),
    rotate: (options.rotate ?? 0).toString(),
    scale: (options.scale ?? 100).toString(),
  })

  return `https://api.dicebear.com/9.x/${style}/svg?${query.toString()}`
})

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
          class="cursor-pointer"
        />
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
          />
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
