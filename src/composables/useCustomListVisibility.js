import {
  computed,
  ref,
  unref
} from 'vue'
import { useI18n } from 'vue-i18n'
import {
  useDialog,
  useMessage
} from 'naive-ui'
import PhGlobeSimple from 'phosphor-vue/dist/esm/components/PhGlobeSimple.vue.js'
import PhLockSimple from 'phosphor-vue/dist/esm/components/PhLockSimple.vue.js'
import { useRecordsStore } from '@/stores/records.store'
import { useAuthStore } from '@/stores/auth.store'
import { errorMessage } from '@/utils/error-message'

function resolveListId(listId) {
  return typeof listId === 'function' ? listId() : unref(listId)
}

/**
 * Shared visibility logic for custom lists.
 * Used both inside a list page and in the privacy settings.
 *
 * @param {string|import('vue').Ref<string>|Function} listId
 */
export function useCustomListVisibility(listId) {
  const { t } = useI18n()
  const recordsStore = useRecordsStore()
  const authStore = useAuthStore()
  const dialog = useDialog()
  const message = useMessage()

  const visibilitySaving = ref(false)

  const customList = computed(() => recordsStore.getCustomList(resolveListId(listId)))
  const isListPublic = computed(() => customList.value?.isPublic ?? false)
  const listIsEmpty = computed(() => !(customList.value?.records?.length))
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

  async function saveVisibility(value) {
    if (!customList.value || visibilitySaving.value) return false

    visibilitySaving.value = true
    try {
      await recordsStore.setCustomListVisibility(resolveListId(listId), value)
      message.success(value ? t('customLists.publicSaved') : t('customLists.privateSaved'))
      return true
    } catch (error) {
      message.error(errorMessage(error, t, 'customLists.visibilitySaveError'))
      return false
    } finally {
      visibilitySaving.value = false
    }
  }

  function requestVisibility(value) {
    if (
      value === isListPublic.value ||
      isVisibilityDisabled.value ||
      visibilitySaving.value
    ) return

    if (value) {
      dialog.warning({
        title: t('customLists.publishConfirmTitle'),
        content: t('customLists.publishConfirm'),
        positiveText: t('customLists.publish'),
        negativeText: t('common.cancel'),
        onPositiveClick: () => saveVisibility(true),
      })
    } else {
      saveVisibility(false)
    }
  }

  function handleClick() {
    if (isVisibilityDisabled.value || visibilitySaving.value) return
    requestVisibility(!isListPublic.value)
  }

  return {
    customList,
    isListPublic,
    listIsEmpty,
    profileIsPublic,
    visibilitySaving,
    isVisibilityDisabled,
    visibilityHint,
    buttonLabel,
    buttonIcon,
    saveVisibility,
    requestVisibility,
    handleClick,
  }
}
