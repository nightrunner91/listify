<script setup>
import {
  computed,
  ref
} from 'vue'
import { useI18n } from 'vue-i18n'
import {
  NButton,
  NTooltip,
  useDialog,
  useMessage
} from 'naive-ui'
import PhGlobeSimple from 'phosphor-vue/dist/esm/components/PhGlobeSimple.vue.js'
import PhLockSimple from 'phosphor-vue/dist/esm/components/PhLockSimple.vue.js'
import { renderIcon } from '@/utils/render-icon'
import { useGridStore } from '@/stores/grid.store'
import { useAuthStore } from '@/stores/auth.store'
import {
  CATEGORIES,
  useRecordsStore
} from '@/stores/records.store'
import { errorMessage } from '@/utils/error-message'

const props = defineProps({
  category: {
    type: String,
    required: true,
  },
})

const { t } = useI18n()
const gridStore = useGridStore()
const authStore = useAuthStore()
const recordsStore = useRecordsStore()
const dialog = useDialog()
const message = useMessage()

const saving = ref(false)

const publicCategories = computed(() => authStore.user?.publicCategories ?? [])
const isCategoryPublic = computed(() => publicCategories.value.includes(props.category))
const profileIsPublic = computed(() => authStore.user?.isPublic ?? false)
const categoryIsEmpty = computed(() => !(recordsStore.records?.[props.category]?.length))

const isVisibilityDisabled = computed(() => (
  !isCategoryPublic.value && (!profileIsPublic.value || categoryIsEmpty.value)
))

const visibilityHint = computed(() => {
  if (isCategoryPublic.value) {
    if (!profileIsPublic.value) return 'categoryVisibility.hiddenProfilePrivate'
    if (categoryIsEmpty.value) return 'categoryVisibility.hiddenEmpty'
    return ''
  }
  if (!profileIsPublic.value) return 'categoryVisibility.profilePrivateHint'
  if (categoryIsEmpty.value) return 'categoryVisibility.emptyHint'
  return ''
})

const buttonLabel = computed(() => (
  isCategoryPublic.value
    ? t('categoryVisibility.visibilityPublic')
    : t('categoryVisibility.visibilityPrivate')
))

const buttonIcon = computed(() => (
  isCategoryPublic.value ? PhGlobeSimple : PhLockSimple
))

const showLabel = computed(() => gridStore.screenLargerThen('s'))

async function saveVisibility(value) {
  if (saving.value) return false

  const nextPublic = new Set(publicCategories.value)
  if (value) nextPublic.add(props.category)
  else nextPublic.delete(props.category)

  saving.value = true
  try {
    const ok = await authStore.updateProfile({publicCategories: CATEGORIES.filter(category => nextPublic.has(category)),})
    if (!ok) {
      message.error(t('categoryVisibility.visibilitySaveError'))
      return false
    }
    message.success(value
      ? t('categoryVisibility.publicSaved')
      : t('categoryVisibility.privateSaved'))
    return true
  } catch (error) {
    message.error(errorMessage(error, t, 'categoryVisibility.visibilitySaveError'))
    return false
  } finally {
    saving.value = false
  }
}

function requestVisibility(value) {
  if (
    value === isCategoryPublic.value ||
    isVisibilityDisabled.value ||
    saving.value
  ) return

  if (value) {
    dialog.warning({
      title: t('categoryVisibility.publishConfirmTitle'),
      content: t('categoryVisibility.publishConfirm'),
      positiveText: t('categoryVisibility.publish'),
      negativeText: t('common.cancel'),
      onPositiveClick: () => saveVisibility(true),
    })
  } else {
    saveVisibility(false)
  }
}

function handleClick() {
  if (isVisibilityDisabled.value || saving.value) return
  requestVisibility(!isCategoryPublic.value)
}
</script>

<template>
  <n-tooltip
    v-if="visibilityHint"
    trigger="hover"
  >
    <template #trigger>
      <span class="category-visibility">
        <n-button
          secondary
          :type="isCategoryPublic ? 'primary' : 'default'"
          :disabled="isVisibilityDisabled"
          :loading="saving"
          :render-icon="renderIcon(buttonIcon)"
          :aria-label="buttonLabel"
          @click="handleClick"
        >
          {{ showLabel ? buttonLabel : '' }}
        </n-button>
      </span>
    </template>
    <span>{{ t(visibilityHint) }}</span>
    <template v-if="!profileIsPublic">
      <br>
      <router-link
        :to="{ name: 'SettingsPrivacy' }"
        class="category-visibility__link"
      >
        {{ t('categoryVisibility.settingsLink') }}
      </router-link>
    </template>
  </n-tooltip>
  <n-button
    v-else
    secondary
    :type="isCategoryPublic ? 'primary' : 'default'"
    :disabled="isVisibilityDisabled"
    :loading="saving"
    :render-icon="renderIcon(buttonIcon)"
    :aria-label="buttonLabel"
    @click="handleClick"
  >
    {{ showLabel ? buttonLabel : '' }}
  </n-button>
</template>

<style scoped>
.category-visibility {
  display: inline-flex;
}

.category-visibility__link {
  color: inherit;
  text-decoration: underline;
}
</style>
