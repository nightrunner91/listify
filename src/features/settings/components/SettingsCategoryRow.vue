<script setup>
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import {
  NIcon,
  NListItem,
  NSwitch,
  NText,
  NThing
} from 'naive-ui'

const props = defineProps({
  category: {
    type: String,
    required: true,
  },
  label: {
    type: String,
    required: true,
  },
  icon: {
    type: [Object, Function],
    required: true,
  },
  count: {
    type: Number,
    default: 0,
  },
  isPublic: {
    type: Boolean,
    default: false,
  },
  profileIsPublic: {
    type: Boolean,
    default: false,
  },
  loading: {
    type: Boolean,
    default: false,
  },
  busy: {
    type: Boolean,
    default: false,
  },
})

const emit = defineEmits(['toggle'])

const { t } = useI18n()

const isDisabled = computed(() => (
  !props.isPublic && (!props.profileIsPublic || props.count === 0)
))

const statusText = computed(() => {
  if (props.isPublic && !props.profileIsPublic) {
    return t('settings.privacy.categories.hiddenByProfile')
  }
  return props.isPublic
    ? t('settings.privacy.categories.statusPublic')
    : t('settings.privacy.categories.statusPrivate')
})

const hintText = computed(() => {
  if (props.isPublic) return ''
  if (!props.profileIsPublic) return t('settings.privacy.categories.profilePrivateHint')
  if (props.count === 0) return t('settings.privacy.categories.emptyHint')
  return ''
})

const switchLabel = computed(() => (
  t('settings.privacy.categories.toggleAria', { name: props.label })
))

function onToggle(value) {
  if (isDisabled.value || props.loading || props.busy) return
  emit('toggle', value)
}
</script>

<template>
  <n-list-item class="settings-category-row px-4">
    <n-thing>
      <template #header>
        <span class="settings-category-row__name">
          <n-icon
            :component="icon"
            :size="18"
          />
          {{ label }}
        </span>
      </template>
      <template #description>
        <n-text
          depth="3"
          class="fz-12"
        >
          {{ count }} {{ t('customLists.items') }} &middot; {{ statusText }}
        </n-text>
        <n-text
          v-if="hintText"
          depth="3"
          class="fz-12 settings-category-row__hint"
        >
          {{ hintText }}
        </n-text>
      </template>
    </n-thing>
    <template #suffix>
      <n-switch
        :value="isPublic"
        :loading="loading"
        :disabled="isDisabled || busy"
        :aria-label="switchLabel"
        @update:value="onToggle"
      />
    </template>
  </n-list-item>
</template>

<style scoped>
.settings-category-row__name {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  color: inherit;
  font-weight: 500;
}

.settings-category-row__hint {
  display: block;
  margin-top: 2px;
}
</style>
