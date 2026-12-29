<script setup>
import {
  computed, ref 
} from 'vue'
import { useI18n } from 'vue-i18n'
import {
  NAlert,
  NList,
  NSpace,
  NText,
  useMessage
} from 'naive-ui'
import { useAuthStore } from '@/stores/auth.store'
import {
  CATEGORIES,
  CATEGORY_ICONS,
  useRecordsStore
} from '@/stores/records.store'
import { errorMessage } from '@/utils/error-message'
import SettingsCategoryRow from './SettingsCategoryRow.vue'

const { t } = useI18n()
const authStore = useAuthStore()
const recordsStore = useRecordsStore()
const message = useMessage()

const saving = ref(null)

const publicCategories = computed(() => authStore.user?.publicCategories ?? [])
const profileIsPublic = computed(() => authStore.user?.isPublic ?? false)

const categories = computed(() => CATEGORIES.map(category => ({
  category,
  label: t(`categories.${category}`),
  icon: CATEGORY_ICONS[category],
  count: recordsStore.records?.[category]?.length || 0,
})))

function isSaving(category) {
  return saving.value === category
}

async function toggleCategory(category, nextPublic) {
  if (saving.value) return

  const current = publicCategories.value
  if (nextPublic === current.includes(category)) return

  const nextSet = new Set(current)
  if (nextPublic) nextSet.add(category)
  else nextSet.delete(category)

  saving.value = category
  try {
    const ok = await authStore.updateProfile({publicCategories: CATEGORIES.filter(item => nextSet.has(item)),})
    if (!ok) {
      message.error(t('settings.privacy.categories.saveError'))
      return
    }
    message.success(nextPublic
      ? t('settings.privacy.categories.publicSaved')
      : t('settings.privacy.categories.privateSaved'))
  } catch (error) {
    message.error(errorMessage(error, t, 'settings.privacy.categories.saveError'))
  } finally {
    saving.value = null
  }
}
</script>

<template>
  <n-space
    vertical
    :size="12"
  >
    <n-text
      depth="3"
      class="fz-12 font-weight-600 letter-spacing-1 settings-categories__title"
    >
      {{ t('settings.privacy.categories.title') }}
    </n-text>

    <n-alert
      v-if="!profileIsPublic"
      type="info"
      :bordered="false"
    >
      {{ t('settings.privacy.categories.profilePrivateNotice') }}
    </n-alert>

    <n-list bordered>
      <settings-category-row
        v-for="item in categories"
        :key="item.category"
        :category="item.category"
        :label="item.label"
        :icon="item.icon"
        :count="item.count"
        :is-public="publicCategories.includes(item.category)"
        :profile-is-public="profileIsPublic"
        :loading="isSaving(item.category)"
        :busy="Boolean(saving)"
        @toggle="toggleCategory(item.category, $event)"
      />
    </n-list>
  </n-space>
</template>

<style scoped>
.settings-categories__title {
  text-transform: uppercase;
}
</style>
