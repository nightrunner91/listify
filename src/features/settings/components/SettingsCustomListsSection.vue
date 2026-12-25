<script setup>
import {computed} from 'vue'
import { useRouter } from 'vue-router'
import { useI18n } from 'vue-i18n'
import {
  NAlert,
  NButton,
  NEmpty,
  NList,
  NSpace,
  NText
} from 'naive-ui'
import { useRecordsStore } from '@/stores/records.store'
import { useAuthStore } from '@/stores/auth.store'
import SettingsCustomListRow from './SettingsCustomListRow.vue'

const { t } = useI18n()
const router = useRouter()
const recordsStore = useRecordsStore()
const authStore = useAuthStore()

const customLists = computed(() => recordsStore.customLists)
const profileIsPublic = computed(() => authStore.user?.isPublic ?? false)

function goToLists() {
  router.push({ name: 'Start' })
}
</script>

<template>
  <n-space
    vertical
    :size="12"
  >
    <n-text
      depth="3"
      class="fz-12 font-weight-600 letter-spacing-1 settings-lists__title"
    >
      {{ t('settings.privacy.lists.title') }}
    </n-text>

    <n-alert
      v-if="!profileIsPublic && customLists.length"
      type="info"
      :bordered="false"
    >
      {{ t('settings.privacy.lists.profilePrivateNotice') }}
    </n-alert>

    <n-list
      v-if="customLists.length"
      bordered
    >
      <settings-custom-list-row
        v-for="list in customLists"
        :key="list.id"
        :list="list"
      />
    </n-list>

    <n-empty
      v-else
      :description="t('settings.privacy.lists.empty')"
      class="py-4"
    >
      <template #extra>
        <n-button
          secondary
          @click="goToLists"
        >
          {{ t('settings.privacy.lists.goToLists') }}
        </n-button>
      </template>
    </n-empty>
  </n-space>
</template>

<style scoped>
.settings-lists__title {
  text-transform: uppercase;
}
</style>
