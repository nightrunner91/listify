<script setup>
import {computed} from 'vue'
import { useI18n } from 'vue-i18n'
import {
  NButton,
  NTooltip
} from 'naive-ui'
import { renderIcon } from '@/utils/render-icon'
import { useGridStore } from '@/stores/grid.store'
import { useCustomListVisibility } from '@/composables/useCustomListVisibility'

const props = defineProps({
  listId: {
    type: String,
    required: true,
  },
})

const { t } = useI18n()
const gridStore = useGridStore()

const {
  isListPublic,
  profileIsPublic,
  visibilitySaving,
  isVisibilityDisabled,
  visibilityHint,
  buttonLabel,
  buttonIcon,
  handleClick,
} = useCustomListVisibility(() => props.listId)

const showLabel = computed(() => gridStore.screenLargerThen('s'))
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
