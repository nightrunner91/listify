<script setup>
import {
  ref,
  computed,
  reactive,
  watch
} from 'vue'
import {
  NModal,
  NSpace,
  NButton,
  NSelect,
  NInput,
  NText,
  NAvatar,
  NSlider,
  NSwitch,
  NGrid,
  NGridItem,
  NScrollbar
} from 'naive-ui'
import RandomIcon from 'phosphor-vue/dist/esm/components/PhDiceFive.vue.js'
import ResetIcon from 'phosphor-vue/dist/esm/components/PhArrowClockwise.vue.js'
import { renderIcon } from '@/utils/render-icon'
import { getContrastTextColor } from '@/utils/color'
import { getApiBaseUrl } from '@/api/client'
import {
  avatarInitials,
  buildAvatarUrl,
} from '@/utils/avatar-url.mjs'
import { useI18n } from 'vue-i18n'

const { t } = useI18n()

function generateRandomSeed() {
  return Math.random().toString(36).substring(2, 12)
}

const props = defineProps({
  show: Boolean,
  currentStyle: {
    type: String,
    default: '',
  },
  currentSeed: {
    type: String,
    default: '',
  },
  currentOptions: {
    type: Object,
    default: () => ({}),
  },
  coverColor: {
    type: String,
    default: '',
  },
})

const emit = defineEmits(['update:show', 'update'])

const selectedStyle = ref(props.currentStyle || 'adventurer-neutral')
const selectedSeed = ref(props.currentSeed || 'default')
const options = reactive({
  flip: false,
  rotate: 0,
  scale: 100,
  ...props.currentOptions
})

watch(() => props.show, (visible) => {
  if (!visible) return
  selectedStyle.value = props.currentStyle || 'adventurer-neutral'
  selectedSeed.value = props.currentSeed || 'default'
  Object.assign(options, {
    flip: false,
    rotate: 0,
    scale: 100,
    ...props.currentOptions
  })
})

const styleOptions = computed(() => [
  {
    label: t('avatarPicker.styles.adventurerNeutral'),
    value: 'adventurer-neutral'
  },
  {
    label: t('avatarPicker.styles.avataaarsNeutral'),
    value: 'avataaars-neutral'
  },
  {
    label: t('avatarPicker.styles.bigEarsNeutral'),
    value: 'big-ears-neutral'
  },
  {
    label: t('avatarPicker.styles.botttsNeutral'),
    value: 'bottts-neutral'
  },
  {
    label: t('avatarPicker.styles.croodlesNeutral'),
    value: 'croodles-neutral'
  },
  {
    label: t('avatarPicker.styles.funEmoji'),
    value: 'fun-emoji'
  },
  {
    label: t('avatarPicker.styles.icons'),
    value: 'icons'
  },
  {
    label: t('avatarPicker.styles.identicon'),
    value: 'identicon'
  },
  {
    label: t('avatarPicker.styles.initials'),
    value: 'initials'
  },
  {
    label: t('avatarPicker.styles.loreleiNeutral'),
    value: 'lorelei-neutral'
  },
  {
    label: t('avatarPicker.styles.pixelArtNeutral'),
    value: 'pixel-art-neutral'
  },
  {
    label: t('avatarPicker.styles.rings'),
    value: 'rings'
  },
  {
    label: t('avatarPicker.styles.shapes'),
    value: 'shapes'
  },
  {
    label: t('avatarPicker.styles.thumbs'),
    value: 'thumbs'
  },
])

const previewTextColor = computed(() => (
  props.coverColor ? getContrastTextColor(props.coverColor) : undefined
))

const previewStyle = computed(() => {
  if (!props.coverColor) return { background: 'var(--n-modal-color)' }
  return {
    backgroundColor: props.coverColor,
    color: previewTextColor.value,
    backgroundImage: 'radial-gradient(circle at 14% 18%, rgba(255, 255, 255, 0.18), transparent 46%), linear-gradient(135deg, rgba(255, 255, 255, 0.06), rgba(0, 0, 0, 0.08))'
  }
})

const previewUrl = computed(() => buildAvatarUrl({
  style: selectedStyle.value,
  seed: selectedSeed.value,
  options,
  apiBase: getApiBaseUrl(),
}))

const previewInitials = computed(() => avatarInitials({ username: selectedSeed.value }))

function randomizeSeed() {
  selectedSeed.value = generateRandomSeed()
}

function resetOptions() {
  Object.assign(options, {
    flip: false,
    rotate: 0,
    scale: 100,
  })
}

function handleSave() {
  emit('update', {
    avatarStyle: selectedStyle.value,
    avatarSeed: selectedSeed.value,
    avatarOptions: {
      flip: options.flip,
      rotate: options.rotate,
      scale: options.scale
    }
  })
  emit('update:show', false)
}
</script>

<template>
  <n-modal
    :show="show"
    preset="card"
    :title="t('avatarPicker.modalTitle')"
    class="avatar-picker-modal w-500"
    @update:show="emit('update:show', $event)"
  >
    <n-space
      vertical
      :size="24"
    >
      <!-- Preview Section -->
      <n-space
        vertical
        :size="0"
        class="avatar-picker-preview rounded-base"
        :style="previewStyle"
      >
        <n-space justify="center">
          <n-avatar
            round
            :size="140"
            :src="previewUrl"
            :img-props="{ alt: t('avatarPicker.modalTitle') }"
            class="avatar-picker-preview__avatar"
          >
            <template #fallback>
              <span class="d-flex align-items-center justify-content-center w-100 h-100">
                {{ previewInitials }}
              </span>
            </template>
          </n-avatar>
        </n-space>
        <n-space
          justify="center"
          class="mt-2"
        >
          <n-button
            size="small"
            quaternary
            class="avatar-picker-preview__action"
            :render-icon="renderIcon(RandomIcon)"
            @click="randomizeSeed"
          >
            {{ t('avatarPicker.randomSeed') }}
          </n-button>
          <n-button
            size="small"
            quaternary
            class="avatar-picker-preview__action"
            :render-icon="renderIcon(ResetIcon)"
            @click="resetOptions"
          >
            {{ t('avatarPicker.resetOptions') }}
          </n-button>
        </n-space>
      </n-space>

      <n-scrollbar
        class="max-h-400"
        trigger="none"
      >
        <n-space
          vertical
          :size="20"
          class="pr-3"
        >
          <!-- Style & Seed -->
          <n-grid
            :cols="2"
            :x-gap="12"
          >
            <n-grid-item>
              <n-space
                vertical
                :size="8"
              >
                <n-text depth="3">
                  {{ t('avatarPicker.avatarStyle') }}
                </n-text>
                <n-select
                  v-model:value="selectedStyle"
                  :options="styleOptions"
                  filterable
                />
              </n-space>
            </n-grid-item>
            <n-grid-item>
              <n-space
                vertical
                :size="8"
              >
                <n-text depth="3">
                  {{ t('avatarPicker.seed') }}
                </n-text>
                <n-input
                  v-model:value="selectedSeed"
                  :placeholder="t('avatarPicker.seedPlaceholder')"
                />
              </n-space>
            </n-grid-item>
          </n-grid>

          <!-- Transformations -->
          <n-grid
            :cols="2"
            :x-gap="24"
            :y-gap="16"
          >
            <n-grid-item>
              <n-space
                vertical
                :size="8"
              >
                <n-text depth="3">
                  {{ t('avatarPicker.rotate', { degrees: options.rotate }) }}
                </n-text>
                <n-slider
                  v-model:value="options.rotate"
                  :min="0"
                  :max="360"
                  :step="1"
                />
              </n-space>
            </n-grid-item>
            <n-grid-item>
              <n-space
                vertical
                :size="8"
              >
                <n-text depth="3">
                  {{ t('avatarPicker.scale', { percent: options.scale }) }}
                </n-text>
                <n-slider
                  v-model:value="options.scale"
                  :min="0"
                  :max="200"
                  :step="1"
                />
              </n-space>
            </n-grid-item>
            <n-grid-item :span="2">
              <n-space
                align="center"
                :wrap-item="false"
              >
                <n-switch v-model:value="options.flip" />
                <n-text depth="3">
                  {{ t('avatarPicker.flip') }}
                </n-text>
              </n-space>
            </n-grid-item>
          </n-grid>
        </n-space>
      </n-scrollbar>

      <n-button
        type="primary"
        block
        size="large"
        @click="handleSave"
      >
        {{ t('avatarPicker.confirm') }}
      </n-button>
    </n-space>
  </n-modal>
</template>

<style scoped lang="scss">
.avatar-picker-preview {
  padding: 1rem 1rem 0.75rem;

  &__avatar {
    flex: 0 0 auto;
    background-color: rgba(255, 255, 255, 0.92);
    box-shadow:
      0 0 0 4px color-mix(in srgb, currentColor 24%, transparent),
      0 12px 28px rgba(0, 0, 0, 0.18);
  }

  &__action {
    color: inherit !important;
    background-color: color-mix(in srgb, currentColor 14%, transparent) !important;

    &:hover {
      background-color: color-mix(in srgb, currentColor 24%, transparent) !important;
    }

    &:active {
      background-color: color-mix(in srgb, currentColor 32%, transparent) !important;
    }
  }
}
</style>
