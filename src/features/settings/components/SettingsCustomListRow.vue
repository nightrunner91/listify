<script setup>
import {computed} from 'vue'
import { useI18n } from 'vue-i18n'
import {
  NListItem,
  NSwitch,
  NText,
  NThing
} from 'naive-ui'
import { useCustomListVisibility } from '@/composables/useCustomListVisibility'

const props = defineProps({
  list: {
    type: Object,
    required: true,
  },
})

const { t } = useI18n()

const {
  isListPublic,
  profileIsPublic,
  visibilitySaving,
  isVisibilityDisabled,
  visibilityHint,
  requestVisibility,
} = useCustomListVisibility(() => props.list.id)

const itemCount = computed(() => props.list.records?.length || 0)

const statusText = computed(() => {
  if (isListPublic.value && !profileIsPublic.value) {
    return t('settings.privacy.lists.hiddenByProfile')
  }
  return isListPublic.value
    ? t('customLists.visibilityPublic')
    : t('customLists.visibilityPrivate')
})

const switchLabel = computed(() => t('settings.privacy.lists.toggleAria', {name: props.list.name}))

const hintText = computed(() => {
  if (!visibilityHint.value) return ''
  if (isListPublic.value && !profileIsPublic.value) return ''
  return t(visibilityHint.value)
})
</script>

<template>
  <n-list-item class="settings-list-row px-4">
    <n-thing>
      <template #header>
        <router-link
          :to="{ name: 'CustomList', params: { id: list.id } }"
          class="settings-list-row__name"
        >
          {{ list.name }}
        </router-link>
      </template>
      <template #description>
        <n-text
          depth="3"
          class="fz-12"
        >
          {{ itemCount }} {{ t('customLists.items') }} &middot; {{ statusText }}
        </n-text>
        <n-text
          v-if="hintText"
          depth="3"
          class="fz-12 settings-list-row__hint"
        >
          {{ hintText }}
        </n-text>
      </template>
    </n-thing>
    <template #suffix>
      <n-switch
        :value="isListPublic"
        :loading="visibilitySaving"
        :disabled="isVisibilityDisabled"
        :aria-label="switchLabel"
        @update:value="requestVisibility"
      />
    </template>
  </n-list-item>
</template>

<style scoped>
.settings-list-row__name {
  color: inherit;
  font-weight: 500;
  text-decoration: none;
}

.settings-list-row__name:hover {
  text-decoration: underline;
}

.settings-list-row__name:focus-visible {
  outline: 2px solid var(--n-primary-color);
  outline-offset: 2px;
  border-radius: 3px;
}

.settings-list-row__hint {
  display: block;
  margin-top: 2px;
}
</style>
