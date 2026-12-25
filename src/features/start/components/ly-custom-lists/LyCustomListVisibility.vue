<script setup>
import {
  ref,
  computed
} from 'vue'
import { useI18n } from 'vue-i18n'
import {
  NButton,
  NTooltip,
  useDialog,
  useMessage
} from 'naive-ui'
import {
  PhGlobeSimple,
  PhLockSimple
} from 'phosphor-vue'
import { renderIcon } from '@/utils/render-icon'
import { useRecordsStore } from '@/stores/records.store'
import { useAuthStore } from '@/stores/auth.store'
import { useGridStore } from '@/stores/grid.store'

const props = defineProps({
  listId: {
    type: String,
    required: true,
  },
})

const { t } = useI18n()
const recordsStore = useRecordsStore()
const authStore = useAuthStore()
const gridStore = useGridStore()
const dialog = useDialog()
const message = useMessage()

const visibilitySaving = ref(false)

const customList = computed(() => recordsStore.getCustomList(props.listId))
const isListPublic = computed(() => customList.value?.isPublic ?? false)
const listIsEmpty = computed(() => !customList.value?.records?.length)
const profileIsPublic = computed(() => authStore.user?.isPublic ?? false)

const isVisibilityDisabled = computed(() => (
  !isListPublic.value && (!profileIsPublic.value || listIsEmpty.value)
))

/** @description Translation key explaining why the action is locked or the list is hidden */
const visibilityHint = computed(() => {
  if (isListPublic.value) {
    if (!profileIsPublic.value) return 'customLists.hiddenProfilePrivate'
    if (listIsEmpty.value) return 'customLists.hiddenEmpty'
    return ''
  }
  if (!profileIsPublic.value) return 'customLists.profilePrivateHint'
  if (listIsEmpty.value) return 'customLists.emptyHint'
  return ''
})

const buttonLabel = computed(() => (
  isListPublic.value ? t('customLists.visibilityPublic') : t('customLists.visibilityPrivate')
))

const buttonIcon = computed(() => (
  isListPublic.value ? PhGlobeSimple : PhLockSimple
))

const showLabel = computed(() => gridStore.screenLargerThen('s'))

async function saveVisibility(value) {
  visibilitySaving.value = true
  try {
    await recordsStore.setCustomListVisibility(props.listId, value)
    message.success(value ? t('customLists.publicSaved') : t('customLists.privateSaved'))
  } catch (e) {
    message.error(e?.message || t('customLists.visibilitySaveError'))
  } finally {
    visibilitySaving.value = false
  }
}

function handleClick() {
  if (isVisibilityDisabled.value) return
  if (isListPublic.value) {
    saveVisibility(false)
    return
  }
  dialog.warning({
    title: t('customLists.publishConfirmTitle'),
    content: t('customLists.publishConfirm'),
    positiveText: t('customLists.publish'),
    negativeText: t('common.cancel'),
    onPositiveClick: () => saveVisibility(true),
  })
}
</script>

<template>
  <n-tooltip
    v-if="visibilityHint"
    trigger="hover"
  >
    <template #trigger>
      <span class="list-visibility">
        <n-button
          secondary
          :type="isListPublic ? 'primary' : 'default'"
          :disabled="isVisibilityDisabled"
          :loading="visibilitySaving"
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
        class="list-visibility__link"
      >
        {{ t('customLists.settingsLink') }}
      </router-link>
    </template>
  </n-tooltip>
  <n-button
    v-else
    secondary
    :type="isListPublic ? 'primary' : 'default'"
    :disabled="isVisibilityDisabled"
    :loading="visibilitySaving"
    :render-icon="renderIcon(buttonIcon)"
    :aria-label="buttonLabel"
    @click="handleClick"
  >
    {{ showLabel ? buttonLabel : '' }}
  </n-button>
</template>

<style scoped>
.list-visibility {
  display: inline-flex;
}

.list-visibility__link {
  color: inherit;
  text-decoration: underline;
}
</style>
